# Authentification et gestion des utilisateurs

Cette documentation couvre les cas UC01 à UC08 implémentés par `UserController` et `UserService`. Les routes sont disponibles sous `/api/users`. L’authentification utilise des access tokens JWT HS256 vérifiés par Spring Security OAuth2 Resource Server. Aucun état de session n’est conservé côté serveur.

## Swagger / OpenAPI

Démarrer l’application, puis ouvrir [http://localhost:8080/swagger-ui/index.html](http://localhost:8080/swagger-ui/index.html). Le document OpenAPI est accessible sur `/v3/api-docs`. Swagger UI et les documents OpenAPI sont autorisés dans `SecurityConfig`.

Les opérations d’authentification et de profil sont annotées avec leurs paramètres, exemples, schémas de réponse et codes d’erreur. La dépendance `springdoc-openapi-starter-webmvc-ui` est déjà présente dans `pom.xml`.

## Fonctionnement JWT

- À l’inscription, le mot de passe est encodé avec BCrypt avant sauvegarde. Les réponses ne contiennent ni le hash ni le token de réinitialisation.
- À la connexion, les identifiants sont vérifiés et un JWT signé en HS256 est retourné. Le token contient `iss`, `sub` (identifiant utilisateur), `iat`, `exp` et `roles`.
- La durée par défaut est de 24 heures (1440 minutes); elle peut être modifiée par `JWT_ACCESS_TOKEN_MINUTES`.
- Pour les appels suivants, transmettre `Authorization: Bearer <accessToken>`.
- Spring Security vérifie la signature, les dates de validité et l’émetteur `traqueur-flotte`. Les rôles deviennent des autorités `ROLE_GESTIONNAIRE`, `ROLE_CONDUCTEUR` ou `ROLE_ADMINISTRATEUR`.
- La déconnexion est stateless: elle ne révoque pas un token déjà émis. Le client doit supprimer son access token; le token reste utilisable au plus jusqu’à son expiration. Un mécanisme de révocation ou des refresh tokens nécessiterait un stockage serveur supplémentaire et n’est pas inclus.
- Toutes les routes exigent un JWT (`anyRequest().authenticated()`), sauf l’inscription, la connexion, la déconnexion, le mot de passe oublié, la réinitialisation, Swagger, la poignée de main `/ws` (JWT vérifié au CONNECT STOMP) et `/api/simulateur/**` (clé `X-Simulateur-Key`). Le rôle et la propriété des ressources sont vérifiés dans les contrôleurs avec `UtilisateurConnecte`, qui relit le compte en base : un compte désactivé reçoit 403 sans attendre l’expiration de son jeton. La matrice des accès est dans `frontend/BACKEND_TODO.md`.

### Clé de signature

La clé n’est pas stockée dans le dépôt. Elle se met dans `.env.properties`, à la racine du projet (ignoré par git), que le back charge au démarrage (`spring.config.import=optional:file:./.env.properties` dans `application.properties`). Elle doit être une chaîne Base64 décodant vers au moins 32 octets aléatoires ; sinon le back refuse de démarrer.

```powershell
# Une seule fois, à la racine du projet
Copy-Item .env.example.properties .env.properties
# Générer une clé (PowerShell 5.1 ou 7), puis la coller dans JWT_SECRET=
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
# Choisir aussi une valeur pour SIMULATEUR_API_KEY= (clé partagée avec le simulateur)

# Lancer le back sans aucune variable $env:
.\mvnw spring-boot:run "-Dspring-boot.run.profiles=websocket-demo"
```

Le fichier est lu depuis le dossier de lancement : lancer le back depuis la racine du projet. Une variable d’environnement du même nom (`JWT_SECRET`, `SIMULATEUR_API_KEY`, `JWT_ACCESS_TOKEN_MINUTES`) reste prioritaire sur le fichier. Le simulateur lit `SIMULATEUR_API_KEY` dans le même fichier (voir `simulateur/README.md`).

Tous les serveurs d’une même application doivent partager la même clé. En production, la fournir depuis un gestionnaire de secrets et la faire tourner selon une procédure planifiée.

## Endpoints

Les exemples utilisent `http://localhost:8080` comme origine. Les réponses d’erreur métier suivent le format `{"erreur":"..."}` ; quand l’erreur porte sur un champ précis (modification du profil et du mot de passe), `"champ"` le nomme : `{"erreur":"Cette adresse email est déjà utilisée.","champ":"email"}`. Une requête JSON mal formée peut également être rejetée par Spring avant le traitement métier.

### UC01 - Inscription

`POST /api/users/inscription`

```json
{
  "nom": "Martin",
  "prenom": "Lea",
  "email": "lea.martin@example.com",
  "motDePasse": "Secret123",
  "role": "GESTIONNAIRE",
  "telephone": "+33123456789"
}
```

`telephone` est facultatif. `nom`, `prenom`, `email`, `motDePasse` et `role` sont requis; le mot de passe doit avoir au moins 8 caractères. Le compte est créé actif.

Réponse `201 Created`:

```json
{
  "id": 42,
  "nom": "Martin",
  "prenom": "Lea",
  "email": "lea.martin@example.com",
  "telephone": "+33123456789",
  "role": "GESTIONNAIRE",
  "actif": true
}
```

Erreurs: `400 Bad Request` si un champ est invalide; `409 Conflict` si l’email ou le téléphone est déjà utilisé.

### UC02 - Connexion

`POST /api/users/connexion`

```json
{
  "email": "lea.martin@example.com",
  "motDePasse": "Secret123"
}
```

Réponse `200 OK`:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresIn": 86400,
  "utilisateur": {
    "id": 42,
    "nom": "Martin",
    "prenom": "Lea",
    "email": "lea.martin@example.com",
    "telephone": "+33123456789",
    "role": "GESTIONNAIRE",
    "actif": true
  },
  "message": "Connexion réussie."
}
```

Erreurs: `401 Unauthorized` si les identifiants ne correspondent pas; `403 Forbidden` si le compte est inactif.

### UC03 - Déconnexion

`POST /api/users/deconnexion`

Réponse `200 OK`, sans corps. Le client supprime son token local. Le token présenté n’est pas révoqué côté serveur et reste valide jusqu’à son expiration.

### UC04 - Consulter son profil

`GET /api/users/{id}`

Exemple: `GET /api/users/42` avec `Authorization: Bearer <accessToken>`.

Réponse `200 OK`: même schéma de profil public que celui présenté à l’inscription. Erreurs: `401 Unauthorized` si aucune session n’est établie; `403 Forbidden` si l’identifiant demandé n’est pas celui de l’utilisateur connecté; `404 Not Found` si le compte n’existe pas.

### UC05 - Modifier son profil

`PUT /api/users/{id}` avec `Authorization: Bearer <accessToken>`:

```json
{
  "nom": "Martin",
  "prenom": "Lea",
  "email": "lea.martin@example.com",
  "telephone": "+33123456789"
}
```

`nom`, `prenom` et `email` sont requis. `telephone` est facultatif; s’il est absent, la valeur actuelle est conservée; s’il est vide, il est effacé. Le rôle et l’état du compte ne sont jamais modifiés par cette route. Réponse `200 OK` avec le profil à jour. Erreurs: `400` (`champ` : `nom`, `prenom` ou `email`), `401`, `403`, `404` ou `409` si une adresse email ou un téléphone unique est déjà utilisé (`champ` : `email` ou `telephone`).

### UC06 - Changer son mot de passe

`PUT /api/users/{id}/mot-de-passe` avec `Authorization: Bearer <accessToken>`:

```json
{
  "motDePasseActuel": "Secret123",
  "nouveauMotDePasse": "AutreSecret123"
}
```

Réponse `200 OK`:

```json
{"message":"Le mot de passe a été modifié."}
```

L’ancien nom de champ `ancienMotDePasse` reste accepté. Erreurs: `400 Bad Request` si le mot de passe actuel est incorrect (`champ` : `motDePasseActuel`), si le nouveau fait moins de 8 caractères ou s’il est identique à l’ancien (`champ` : `nouveauMotDePasse`); `401`, `403` ou `404` selon l’accès et l’existence du compte.

### UC07 - Mot de passe oublié et réinitialisation

Demander un token avec `POST /api/users/mot-de-passe-oublie`:

```json
{"email":"lea.martin@example.com"}
```

Pour un compte connu, réponse `200 OK`:

```json
{"message":"Un token a été généré et journalisé."}
```

Le token UUID a une durée de validité de 30 minutes. Il est actuellement écrit dans les logs applicatifs (aucun service d’envoi de courriel n’est configuré). Un email invalide donne `400`; un compte inconnu donne `404`.

Terminer la réinitialisation avec `POST /api/users/reinitialiser-mot-de-passe`:

```json
{
  "token": "uuid-copie-depuis-les-logs",
  "nouveauMotDePasse": "NouveauSecret123"
}
```

Réponse `200 OK`:

```json
{"message":"Le mot de passe a été réinitialisé."}
```

Un token absent, inconnu ou expiré, ou un nouveau mot de passe trop court, donne `400 Bad Request`. Le token est consommé après succès.

### UC08 - Supprimer son compte

`DELETE /api/users/{id}` avec `Authorization: Bearer <accessToken>`, par l’utilisateur lui-même ou par un administrateur. Réponse `204 No Content`. Le client doit ensuite supprimer le token, qui reste autrement valide jusqu’à expiration (mais un compte supprimé reçoit 403 sur les routes protégées). Erreurs: `401`, `403` (autre compte, sans être administrateur) ou `404`.

Gestionnaire : ses flottes, leurs véhicules et leurs alertes sont supprimés. Conducteur : son véhicule est d’abord dissocié (il reste dans sa flotte) et ses alertes passées sont conservées.

## Tester avec curl

Sur PowerShell, le wrapper `curl` peut être un alias de `Invoke-WebRequest`; utiliser `curl.exe` pour les exemples ci-dessous.

```powershell
$login = curl.exe -s -H "Content-Type: application/json" -d '{"email":"lea.martin@example.com","motDePasse":"Secret123"}' http://localhost:8080/api/users/connexion | ConvertFrom-Json
$token = $login.accessToken
curl.exe -i -H "Authorization: Bearer $token" http://localhost:8080/api/users/42
curl.exe -i -X POST http://localhost:8080/api/users/deconnexion
```

Dans Swagger UI, exécuter d’abord l’opération de connexion puis copier `accessToken`. Cliquer sur **Authorize** et saisir `Bearer <accessToken>` (ou le token si Swagger ajoute automatiquement le préfixe Bearer); les opérations de profil et suppression déclarent le schéma `bearerAuth`. Ne pas copier un mot de passe ou la clé de signature dans un dépôt ou des logs.

## Intégration par les autres contrôleurs

Le client transmet `Authorization: Bearer <accessToken>`.

Pour récupérer l’identité dans un contrôleur Spring MVC, injecter `@AuthenticationPrincipal Jwt jwt` et appeler `UtilisateurConnecte.exiger(jwt)` (compte actif, 401 / 403 sinon) ou `exigerRole(jwt, Role...)`. Le contrôle de propriété (flotte du gestionnaire, conducteur lui-même) reste à faire dans le contrôleur ou le service, comme dans `VehiculeService.verifierAccesFlotte`. `SecurityConfig` exige un JWT sur toute route qui n’est pas explicitement publique : une nouvelle route est donc protégée par défaut.

Transmettre les tokens uniquement sur HTTPS en production et les conserver côté client avec soin. L’API désactive CSRF et n’émet pas de refresh token. Les JWT restent valides jusqu’à expiration, notamment après une déconnexion ou un changement de mot de passe.

## Notes de schéma et de migration

Hibernate est configuré avec `ddl-auto=update`; au démarrage, il doit ajouter les champs de token de réinitialisation et rendre `telephone` nullable. Les anciens mots de passe stockés en clair ne correspondent pas aux nouveaux hashes BCrypt et nécessitent une migration dédiée ou une réinitialisation par UC07.



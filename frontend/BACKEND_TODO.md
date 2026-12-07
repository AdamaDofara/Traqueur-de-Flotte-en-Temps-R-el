# Points à traiter côté back

Ce fichier suit ce que le front attend du back : ce qui a été fait, ce que le front compense
encore et ce qui reste à faire. Rien n'est mocké côté front.

## Ajouté sur la branche `feature/front-conducteur`

Ces routes et canaux ont été ajoutés au back avec accord, ils ne sont plus simulés :

| Besoin | Route / canal | Accès |
|---|---|---|
| Position du conducteur en direct | `/topic/conducteur/{id}/positions` (même `PositionGpsMessage` que la flotte) | le conducteur lui-même |
| Véhicule, zone et dernière position du conducteur | `GET /api/vehicules/conducteur/{id}` → `ConducteurVehiculeDTO` (404 sans véhicule) | JWT du conducteur |
| Historique des alertes du conducteur | `GET /api/conducteurs/{id}/alertes` → `AlerteResponseDTO[]` | JWT du conducteur |
| Conducteur au moment de l'alerte | `Alerte.conducteur` (nullable, `ON DELETE SET NULL`) | — |
| Véhicule simulé dès l'association | `actif = true` à l'association, `false` à la dissociation | — |

Les alertes enregistrées avant l'ajout de `Alerte.conducteur` ont ce champ vide et n'apparaissent
dans l'historique d'aucun conducteur. Rattachement facultatif (approximatif si le véhicule a changé de conducteur) :

```sql
UPDATE alerte a JOIN vehicule v ON v.vehicule_id = a.vehicule_id
SET a.conducteur_id = v.conducteur_id WHERE a.conducteur_id IS NULL;
```

## Fait côté back pour les espaces gestionnaire et administrateur

Le détail des routes (méthode, URL, rôle, corps, réponse, erreurs) est dans la section suivante.


| Sujet | Ce qui a changé |
|---|---|
| Erreurs | Toute `ResponseStatusException` renvoie `{ "erreur": "message" }` (`ApiExceptionHandler`), comme `/api/users`. `VehiculeService` renvoie 400 / 404 / 409 avec un message au lieu de 500. Nouveau : 409 « Ce véhicule a déjà un conducteur. Dissociez-le d'abord. » (l'ancien conducteur n'est plus écrasé). JSON illisible ou paramètre invalide → 400 lisible. |
| Dates | `AlerteResponseDTO.horodatageSortie` / `horodatageEntree` sont des `Instant` : `"2026-03-14T09:26:53Z"`. Colonnes inchangées (UTC). `lireDateUtc` accepte les deux formats. |
| Vitesse | `PositionGpsMessage.vitesseKmh` (STOMP et `GET /api/flottes/{id}/positions`) et `ConducteurVehiculeDTO.derniereVitesseKmh`. Le simulateur envoie sa vitesse ; sinon le back la calcule entre deux positions (1 à 120 s d'écart), sinon `null`. Le front utilise `vitesseKmh` et calcule seulement si elle manque. |
| Noms et compteurs | `VehiculeResponseDTO` + `conducteurPrenom`, `conducteurNom`. `VehiculeDTO` (détail de flotte) + `conducteurId`, `conducteurPrenom`, `conducteurNom`. `FlotteDTO` + `gestionnairePrenom`, `gestionnaireNom`, `nombreVehicules`, `nombreVehiculesActifs`. `FlotteDetailDTO` + `gestionnairePrenom`, `gestionnaireNom`. `AlerteResponseDTO` + `immatriculation`, `flotteId`, `flotteNom`, `conducteurId`, `conducteurPrenom`, `conducteurNom` (conducteur au moment de la sortie), `gestionnaireId`, `gestionnairePrenom`, `gestionnaireNom`. |
| Flottes | `PUT /flottes/{id}` (nom + zone, zone à `null` = supprimée) et `DELETE /flottes/{id}` (204), réservés au gestionnaire propriétaire (JWT) : 403 pour l'admin et les autres comptes. La zone est validée aussi à la création (trois valeurs ou aucune, rayon > 0). Front : `creerFlotte`, `modifierFlotte`, `supprimerFlotte`. |
| Suppressions (option A) | Supprimer un véhicule supprime ses alertes. Supprimer une flotte supprime ses véhicules et leurs alertes ; les conducteurs sont dissociés, leurs comptes conservés. Supprimer un compte gestionnaire supprime aussi les alertes de ses flottes ; supprimer un compte conducteur le dissocie de son véhicule. Front : `ConfirmDialog`, `SuppressionFlotteDialog`, `SuppressionVehiculeDialog` (nombre de véhicules, d'alertes, conducteurs dissociés), prêts pour les écrans gestionnaire. |
| Véhicules (front) | `creerVehicule`, `modifierVehicule`, `supprimerVehicule`, `associerConducteur`, `dissocierConducteur` dans `api/vehicules.js` (routes existantes). |
| Alertes | `GET /api/vehicules/{id}/alertes` (gestionnaire de la flotte ou admin) et `GET /api/alertes` (admin), de la plus récente à la plus ancienne. Front : `getAlertesVehicule`, `getToutesAlertes`. |
| Comptes | `GET /api/users/conducteurs?email=` (gestionnaire ou admin) → conducteur et son véhicule éventuel ; 404 « Aucun compte conducteur avec cette adresse e-mail. ». `PATCH /api/users/{id}/actif` `{ actif }` (admin, jamais son propre compte). Front : `rechercherConducteur`, `changerEtatCompte`. |

## Routes ajoutées ou modifiées (commits ① à ⑦)

Toutes les erreurs ont le même corps : `{ "erreur": "message lisible" }`. Exception : un 401 renvoyé par
Spring Security (jeton absent ou expiré sur une route protégée) n'a pas de corps.
« JWT » = en-tête `Authorization: Bearer <accessToken>` ; l'utilisateur est lu dans le jeton, pas dans l'URL.

### Nouvelles routes

| Méthode | URL | Rôle (JWT) | Corps | Réponse | Erreurs |
|---|---|---|---|---|---|
| PUT | `/flottes/{id}` | GESTIONNAIRE propriétaire de la flotte | `{ nom, centreLatitude, centreLongitude, rayonMetres }` ; zone : les 3 valeurs, ou les 3 à `null` pour la supprimer | 200 `FlotteDTO` | 400 nom vide, zone incomplète, latitude / longitude hors bornes, rayon ≤ 0 ; 401 ; 403 (admin, autre gestionnaire, conducteur) ; 404 ; 409 nom déjà pris |
| DELETE | `/flottes/{id}` | GESTIONNAIRE propriétaire | — | 204 ; supprime ses véhicules et leurs alertes, dissocie les conducteurs (comptes conservés) | 401 ; 403 ; 404 |
| GET | `/api/vehicules/{id}/alertes` | GESTIONNAIRE de la flotte du véhicule, ADMINISTRATEUR | — | 200 `AlerteResponseDTO[]`, plus récente d'abord | 401 ; 403 ; 404 |
| GET | `/api/alertes` | ADMINISTRATEUR | — | 200 `AlerteResponseDTO[]` (toutes les flottes), plus récente d'abord | 401 ; 403 |
| GET | `/api/users/conducteurs?email=` | GESTIONNAIRE, ADMINISTRATEUR | — (e-mail exact, casse ignorée) | 200 `{ id, prenom, nom, email, telephone, actif, vehiculeId, immatriculation }` (véhicule à `null` s'il n'y en a pas) | 400 e-mail vide ; 401 ; 403 ; 404 « Aucun compte conducteur avec cette adresse e-mail. » (aussi si le compte a un autre rôle) |
| PATCH | `/api/users/{id}/actif` | ADMINISTRATEUR, jamais sur son propre compte | `{ "actif": true \| false }` | 200 `UserResponseDTO` | 400 `actif` absent ; 401 ; 403 (pas admin, ou son propre compte) ; 404 |

### Routes existantes dont le comportement change (accès inchangé jusqu'à ⑧)

| Méthode | URL | Changement |
|---|---|---|
| POST | `/flottes?gestionnaireId=` | 400 si la zone est incomplète, hors bornes ou de rayon ≤ 0 (avant : acceptée). Réponse `FlotteDTO` enrichie. |
| POST, PUT | `/api/vehicules`, `/api/vehicules/{id}` | 400 champ manquant, 404 flotte / véhicule, 409 immatriculation déjà utilisée (avant : 500). |
| DELETE | `/api/vehicules/{id}` | Supprime aussi les alertes du véhicule (avant : 500 si le véhicule avait des alertes). Le compte du conducteur est conservé. |
| PUT | `/api/vehicules/{id}/conducteur` | 409 « Ce véhicule a déjà un conducteur. Dissociez-le d'abord. » (avant : l'ancien conducteur était remplacé sans prévenir) ; 409 conducteur déjà associé ailleurs ; 400 pas un conducteur ; 404. |
| DELETE | `/api/users/{id}` | Gestionnaire : ses flottes, leurs véhicules et leurs alertes sont supprimés (avant : erreur s'il y avait des alertes). Conducteur : dissocié de son véhicule d'abord. |
| GET | `/api/conducteurs/{id}/alertes`, `/api/flottes/{id}/alertes` | Dates en `Instant` avec `Z` ; champs ajoutés (voir ci-dessous). |
| POST | `/api/simulateur/positions` | Champ facultatif `vitesseKmh` dans chaque point. |
| STOMP | `/app/positions` | Champ facultatif `vitesseKmh`. |

### Champs ajoutés aux réponses (aucun retiré)

| DTO | Champs ajoutés |
|---|---|
| `FlotteDTO` (`GET /flottes`, `/flottes/gestionnaire/{id}`, POST, PUT) | `gestionnairePrenom`, `gestionnaireNom`, `nombreVehicules`, `nombreVehiculesActifs` |
| `FlotteDetailDTO` (`GET /flottes/{id}`) | `gestionnairePrenom`, `gestionnaireNom` ; dans `vehicules[]` : `conducteurId`, `conducteurPrenom`, `conducteurNom` |
| `VehiculeResponseDTO` (`/api/vehicules/**`) | `conducteurPrenom`, `conducteurNom` |
| `AlerteResponseDTO` | `immatriculation`, `flotteId`, `flotteNom`, `conducteurId`, `conducteurPrenom`, `conducteurNom` (conducteur au moment de la sortie), `gestionnaireId`, `gestionnairePrenom`, `gestionnaireNom` ; `horodatageSortie` / `horodatageEntree` au format `"2026-03-14T09:26:53Z"` |
| `PositionGpsMessage` (STOMP, `GET /api/flottes/{id}/positions`) | `vitesseKmh` (km/h, `null` si inconnue) |
| `ConducteurVehiculeDTO` (`GET /api/vehicules/conducteur/{id}`) | `derniereVitesseKmh` |

Base de données : une colonne nullable `vehicule.derniere_vitesse_kmh`, créée par `ddl-auto=update`.

## Compensé côté front

| Constat | Ce que fait le front | Évolution souhaitée |
|---|---|---|
| Le back ne garde que la dernière position | Trajet gardé en mémoire, 200 positions max par véhicule (`realtime/trails.js`) | Historique de positions, si besoin d'un tracé après rechargement |
| `/ws` n'autorise aucune origine | Le proxy Vite réécrit l'en-tête `Origin` (`vite.config.ts`) | `setAllowedOrigins(...)` pour un déploiement sans proxy |

## Reste à faire

### ⑧ Sécurité des routes existantes (validée, en attente : les collègues doivent être prévenus)

Aujourd'hui `anyRequest().permitAll()` : les routes existantes répondent sans jeton. Seules les routes ajoutées
ci-dessus et les routes conducteur exigent un JWT.

- Toutes les routes `/api/**` et `/flottes/**` authentifiées, sauf inscription, connexion, mot de passe oublié,
  réinitialisation, Swagger et `/api/simulateur/**` (clé `X-Simulateur-Key`).
- `GET /api/users` réservé à l'administrateur : il expose aujourd'hui l'e-mail et le téléphone de tous les comptes.
- Le simulateur lit ses véhicules sur `/api/simulateur/vehicules` (clé) au lieu de `GET /flottes` et `GET /api/vehicules/flotte/{id}`.
- `gestionnaireId` (`POST /flottes`) et `utilisateurId` (`GET /flottes/{id}`) deviennent facultatifs : l'utilisateur vient du JWT, 403 s'ils diffèrent.
- Routes véhicules (créer, modifier, supprimer, associer, dissocier) : gestionnaire propriétaire de la flotte ;
  l'administrateur est en lecture seule (403). Lectures : propriétaire ou administrateur.
- Un seul contrôle d'accès (`UtilisateurConnecte`) : un compte désactivé perd l'accès sans attendre l'expiration du jeton (15 min).

### Plus tard

- Historique des positions (tracé après rechargement de la page).
- `setAllowedOrigins` sur `/ws` pour un déploiement sans proxy.
- Désactiver un conducteur ne dissocie pas son véhicule : le simulateur continue de l'animer. À décider.

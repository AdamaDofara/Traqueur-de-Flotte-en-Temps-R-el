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
| Comptes | `GET /api/users/conducteurs?email=` (gestionnaire ou admin) → conducteur et son véhicule éventuel ; 404 « Aucun compte conducteur avec cette adresse e-mail. ». `PATCH /api/users/{id}/actif` `{ actif }` (admin, jamais son propre compte) ; désactiver un conducteur passe son véhicule à `actif = false` sans le dissocier (plus suivi ni simulé), le réactiver le repasse à `true`. Front : `rechercherConducteur`, `changerEtatCompte`, `getUtilisateurs`. |
| Profil | `PUT /api/users/{id}` et `PUT /api/users/{id}/mot-de-passe` (soi-même) testés. Le mot de passe actuel s'envoie dans `motDePasseActuel` (`ancienMotDePasse` reste accepté). Les erreurs de ces deux routes ajoutent `champ` (`nom`, `prenom`, `email`, `telephone`, `motDePasseActuel`, `nouveauMotDePasse`) pour placer le message sous le bon champ. Front : `modifierProfil`, `changerMotDePasse`, `champErreur`, page `/conducteur/profil`. |
| Sécurité (⑧) | Toutes les routes exigent un JWT, sauf inscription, connexion, déconnexion, mot de passe oublié / réinitialisation, Swagger, `/ws` (JWT au CONNECT STOMP) et `/api/simulateur/**` (clé). Rôle et propriété vérifiés sur le compte relu en base : un compte désactivé perd l'accès sans attendre l'expiration du jeton. Administrateur en lecture seule sur les flottes et les véhicules. Le simulateur lit ses véhicules sur `GET /api/simulateur/vehicules`. Matrice des accès ci-dessous. |

## Routes ajoutées ou modifiées (commits ① à ⑧)

Toutes les erreurs ont le même corps : `{ "erreur": "message lisible" }`. Exception : un 401 renvoyé par
Spring Security (jeton absent ou expiré sur une route protégée) n'a pas de corps.
« JWT » = en-tête `Authorization: Bearer <accessToken>` ; l'utilisateur est lu dans le jeton, pas dans l'URL.
Sur une route protégée : 401 sans jeton ou jeton expiré ; 403 si le rôle ou la propriété ne convient pas,
si le compte est désactivé (« Compte inaccessible. ») ou si un ancien paramètre `…Id` désigne un autre compte.

### Accès à toutes les routes (après ⑧)

« Propriétaire » = gestionnaire de la flotte concernée. Un conducteur reçoit 403 partout ailleurs que sur ses propres routes.

| Méthode | URL | Accès |
|---|---|---|
| POST | `/api/users/inscription`, `/connexion`, `/deconnexion`, `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | public |
| GET | `/api/users` | administrateur → `UserDTO[]` `{ id, nom, prenom, email, telephone, role, actif }` |
| GET, PUT | `/api/users/{id}`, PUT `/api/users/{id}/mot-de-passe` | soi-même |
| DELETE | `/api/users/{id}` | soi-même ou administrateur |
| GET | `/api/users/conducteurs?email=` | gestionnaire, administrateur |
| PATCH | `/api/users/{id}/actif` | administrateur, pas sur son propre compte |
| GET | `/flottes` | administrateur (toutes), gestionnaire (les siennes) |
| GET | `/flottes/gestionnaire/{id}` | le gestionnaire lui-même, administrateur |
| GET | `/flottes/{id}` (`?utilisateurId=` facultatif) | propriétaire, administrateur |
| POST | `/flottes` (`?gestionnaireId=` facultatif) | gestionnaire (flotte créée pour lui) |
| PUT, DELETE | `/flottes/{id}` | propriétaire |
| GET | `/api/flottes/{id}/positions`, `/api/flottes/{id}/alertes` | propriétaire, administrateur |
| GET | `/api/vehicules/flotte/{flotteId}`, `/api/vehicules/{id}`, `/api/vehicules/{id}/alertes` | propriétaire, administrateur |
| POST, PUT, DELETE | `/api/vehicules`, `/api/vehicules/{id}`, `/api/vehicules/{id}/conducteur` | propriétaire (administrateur : 403 « L'administrateur a un accès en lecture seule. ») |
| GET | `/api/vehicules/conducteur/{id}`, `/api/conducteurs/{id}/alertes` | le conducteur lui-même |
| GET | `/api/alertes` | administrateur |
| GET, POST | `/api/simulateur/vehicules`, `/api/simulateur/positions` | en-tête `X-Simulateur-Key` (pas de JWT) |
| STOMP | `/ws` | JWT dans l'en-tête `Authorization` du CONNECT |

### Nouvelles routes

| Méthode | URL | Rôle (JWT) | Corps | Réponse | Erreurs |
|---|---|---|---|---|---|
| PUT | `/flottes/{id}` | GESTIONNAIRE propriétaire de la flotte | `{ nom, centreLatitude, centreLongitude, rayonMetres }` ; zone : les 3 valeurs, ou les 3 à `null` pour la supprimer | 200 `FlotteDTO` | 400 nom vide, zone incomplète, latitude / longitude hors bornes, rayon ≤ 0 ; 401 ; 403 (admin, autre gestionnaire, conducteur) ; 404 ; 409 nom déjà pris |
| DELETE | `/flottes/{id}` | GESTIONNAIRE propriétaire | — | 204 ; supprime ses véhicules et leurs alertes, dissocie les conducteurs (comptes conservés) | 401 ; 403 ; 404 |
| GET | `/api/vehicules/{id}/alertes` | GESTIONNAIRE de la flotte du véhicule, ADMINISTRATEUR | — | 200 `AlerteResponseDTO[]`, plus récente d'abord | 401 ; 403 ; 404 |
| GET | `/api/alertes` | ADMINISTRATEUR | — | 200 `AlerteResponseDTO[]` (toutes les flottes), plus récente d'abord | 401 ; 403 |
| GET | `/api/users/conducteurs?email=` | GESTIONNAIRE, ADMINISTRATEUR | — (e-mail exact, casse ignorée) | 200 `{ id, prenom, nom, email, telephone, actif, vehiculeId, immatriculation }` (véhicule à `null` s'il n'y en a pas) | 400 e-mail vide ; 401 ; 403 ; 404 « Aucun compte conducteur avec cette adresse e-mail. » (aussi si le compte a un autre rôle) |
| PATCH | `/api/users/{id}/actif` | ADMINISTRATEUR, jamais sur son propre compte | `{ "actif": true \| false }` | 200 `UserResponseDTO` | 400 `actif` absent ; 401 ; 403 (pas admin, ou son propre compte) ; 404 |

### Routes existantes dont le comportement change

| Méthode | URL | Changement |
|---|---|---|
| POST | `/flottes` | Le gestionnaire vient du JWT ; `gestionnaireId` facultatif (403 s'il désigne un autre compte). 400 si la zone est incomplète, hors bornes ou de rayon ≤ 0 (avant : acceptée). Réponse `FlotteDTO` enrichie. |
| GET | `/flottes`, `/flottes/{id}` | `GET /flottes` : les siennes pour un gestionnaire, toutes pour l'administrateur. `utilisateurId` facultatif (403 s'il désigne un autre compte). |
| GET | `/api/vehicules/flotte/{flotteId}` | 404 si la flotte n'existe pas (avant : liste vide). |
| GET | `/api/users` | Administrateur seulement ; champ `actif` ajouté. |
| POST, PUT | `/api/vehicules`, `/api/vehicules/{id}` | 400 champ manquant, 404 flotte / véhicule, 409 immatriculation déjà utilisée (avant : 500). |
| DELETE | `/api/vehicules/{id}` | Supprime aussi les alertes du véhicule (avant : 500 si le véhicule avait des alertes). Le compte du conducteur est conservé. |
| PUT | `/api/vehicules/{id}/conducteur` | 409 « Ce véhicule a déjà un conducteur. Dissociez-le d'abord. » (avant : l'ancien conducteur était remplacé sans prévenir) ; 409 conducteur déjà associé ailleurs ; 400 pas un conducteur ; 404. |
| PUT | `/api/users/{id}` | Soi-même. `{ nom, prenom, email, telephone? }` → 200 `UserResponseDTO` ; téléphone absent = conservé, vide = effacé ; rôle et état jamais modifiés. Erreurs avec `champ` : 400 (`nom`, `prenom`, `email`), 409 (`email`, `telephone`) ; 401 ; 403 autre compte. |
| PUT | `/api/users/{id}/mot-de-passe` | Soi-même. `{ motDePasseActuel, nouveauMotDePasse }` (ancien nom `ancienMotDePasse` accepté) → 200 `{ message }`. 400 avec `champ` : `motDePasseActuel` (« Le mot de passe actuel est incorrect. »), `nouveauMotDePasse` (moins de 8 caractères, ou identique) ; 401 ; 403 autre compte. |
| DELETE | `/api/users/{id}` | Soi-même ou administrateur (403 sinon). Gestionnaire : ses flottes, leurs véhicules et leurs alertes sont supprimés (avant : erreur s'il y avait des alertes). Conducteur : dissocié de son véhicule d'abord. |
| GET | `/api/conducteurs/{id}/alertes`, `/api/flottes/{id}/alertes` | Dates en `Instant` avec `Z` ; champs ajoutés (voir ci-dessous). |
| POST | `/api/simulateur/positions` | Champ facultatif `vitesseKmh` dans chaque point. Position refusée (« Ce véhicule n'est pas actif. ») pour un véhicule inactif. |
| GET | `/api/simulateur/vehicules` (nouvelle, clé) | `[{ vehiculeId, flotteId, centreLatitude, centreLongitude, rayonMetres }]` : véhicules actifs, avec un conducteur, dans une flotte qui a une zone. Remplace la lecture de `GET /flottes` et `GET /api/vehicules/flotte/{id}` par le simulateur. |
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
| `UserDTO` (`GET /api/users`) | `actif` |
| Erreurs (`ApiError`) | `champ` facultatif (absent si l'erreur ne porte pas sur un champ précis ; aujourd'hui rempli par les deux routes de profil) |

Base de données : une colonne nullable `vehicule.derniere_vitesse_kmh`, créée par `ddl-auto=update`.

## Compensé côté front

| Constat | Ce que fait le front | Évolution souhaitée |
|---|---|---|
| Le back ne garde que la dernière position | Trajet gardé en mémoire, 200 positions max par véhicule (`realtime/trails.js`) | Historique de positions, si besoin d'un tracé après rechargement |
| `/ws` n'autorise aucune origine | Le proxy Vite réécrit l'en-tête `Origin` (`vite.config.ts`) | `setAllowedOrigins(...)` pour un déploiement sans proxy |

## Reste à faire

- Historique des positions (tracé après rechargement de la page).
- `setAllowedOrigins` sur `/ws` pour un déploiement sans proxy.
- Pas de jeton de rafraîchissement : la session expire au bout de 15 min (le front renvoie vers `/connexion`).

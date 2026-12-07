# Points à traiter côté back

Ce fichier liste ce que le front attend du back et qui n'existe pas encore,
ou qui existe sous une forme que le front doit compenser.
Chaque entrée indique ce que fait le front en attendant.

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

## Traité côté back (suite de ce fichier)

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

## Compensé côté front

| Constat | Ce que fait le front | Évolution souhaitée |
|---|---|---|
| Le back ne garde que la dernière position | Trajet gardé en mémoire, 200 positions max par véhicule (`realtime/trails.js`) | Historique de positions, si besoin d'un tracé après rechargement |
| `/ws` n'autorise aucune origine | Le proxy Vite réécrit l'en-tête `Origin` (`vite.config.ts`) | `setAllowedOrigins(...)` pour un déploiement sans proxy |

## Manquant pour les espaces gestionnaire et administrateur (pas encore développés)

Rien n'est mocké pour l'instant : ces écrans ne sont pas commencés. Liste reprise de CLAUDE.md et vérifiée dans le code :

- Recherche d'un compte CONDUCTEUR par e-mail, pour l'association (`PUT /api/vehicules/{id}/conducteur` attend un `conducteurId`).
- Activer / désactiver un compte (admin).
- `GET /flottes`, `GET /api/vehicules/**`, `GET /api/users` sont publics (`anyRequest().permitAll()`) ;
  `GET /api/users` expose ainsi l'e-mail et le téléphone de tous les comptes sans authentification.

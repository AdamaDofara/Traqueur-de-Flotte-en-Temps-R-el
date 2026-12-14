# Simulateur GPS

`SimulateurApp.java` est un programme Java autonome, séparé du backend. Il joue le rôle des boîtiers GPS des véhicules : il récupère les véhicules à animer via l'API REST, simule leurs déplacements et envoie leurs positions au backend en HTTP.

Il ne fait aucun contrôle de géofencing et n'envoie aucune alerte. Cette partie est gérée côté backend à partir des positions reçues sur `/api/simulateur/positions`.

## Prérequis

- Java 17 ou plus récent (le fichier se lance directement, sans compilation ni dépendance).
- Le backend démarré avec le profil `websocket-demo` et accessible (par défaut `http://127.0.0.1:8080`).
- Un fichier `.env.properties` à la racine du projet, avec `JWT_SECRET` et `SIMULATEUR_API_KEY` (voir ci-dessous). Le backend et le simulateur lisent la même clé dans ce fichier.
- Au moins une flotte avec une zone définie (`centreLatitude`, `centreLongitude`, `rayonMetres`) et un véhicule associé à un conducteur (compte actif).

## Lancement

Une seule fois, créer `.env.properties` à partir de l'exemple (le fichier est ignoré par git), puis y remplacer les deux valeurs (la commande qui génère `JWT_SECRET` est dans le fichier) :

```powershell
Copy-Item .env.example.properties .env.properties
```

Ensuite, sans aucune variable `$env:`, à la racine du dépôt :

```powershell
# Terminal 1 : backend (MySQL démarré)
.\mvnw spring-boot:run "-Dspring-boot.run.profiles=websocket-demo"

# Terminal 2 : simulateur
java .\simulateur\SimulateurApp.java
```

Les deux programmes lisent `.env.properties` dans le dossier de lancement : il faut donc les lancer depuis la racine du projet. Une variable d'environnement `SIMULATEUR_API_KEY` (ou `JWT_SECRET` pour le backend), si elle est définie, reste prioritaire sur le fichier.

Pour viser un autre backend, passez son URL en argument :

```powershell
java .\simulateur\SimulateurApp.java http://127.0.0.1:8080
```

Arrêt avec `Ctrl+C`. Le simulateur n'utilise pas de JWT : chaque requête porte l'en-tête `X-Simulateur-Key`.

## Fonctionnement

Deux tâches tournent sur un même thread, ce qui évite tout accès concurrent à l'état des véhicules.

| Tâche | Fréquence | Rôle |
|---|---|---|
| Rafraîchissement | toutes les 30 s (dès le démarrage) | Met à jour la liste des véhicules simulés |
| Tick | toutes les 3 s | Fait avancer chaque véhicule et envoie les positions |

### Rafraîchissement

1. `GET /api/simulateur/vehicules` (en-tête `X-Simulateur-Key`) : `[{ vehiculeId, flotteId, centreLatitude, centreLongitude, rayonMetres }]`.
2. Le backend n'y met que les véhicules actifs, avec un conducteur, dans une flotte qui a une zone. Un véhicule dont le conducteur est désactivé n'y figure plus.
3. Une zone invalide est ignorée.
4. Un nouveau véhicule apparaît dans une position aléatoire dans la moitié centrale de sa zone. Un véhicule déjà connu garde son état. Un véhicule devenu inactif ou supprimé est retiré.

### Tick

Chaque véhicule avance, puis toutes les positions sont envoyées en une seule requête :

```
POST /app/positions
Content-Type: application/json

[
  { "vehiculeId": 1, "latitude": 49.4171, "longitude": 2.8264, "vitesseKmh": 41.3, "timestamp": "2026-12-01T19:32:20Z" },
  { "vehiculeId": 2, "latitude": 49.4180, "longitude": 2.8250, "vitesseKmh": 72.9, "timestamp": "2026-12-01T19:32:20Z" }
]
```

Le timestamp est en UTC (ISO 8601), identique pour tous les véhicules d'un même envoi. `vitesseKmh` (facultative) est la vitesse du dernier tick ; le back la diffuse dans `PositionGpsMessage.vitesseKmh`. Une réponse HTTP non 2xx est affichée dans la console, sans interrompre le simulateur.

## Modèle de déplacement

Chaque véhicule a une position, un cap (0 = nord, sens horaire) et une vitesse.

- **Vitesse** : tirée entre 8 et 14 m/s (environ 30 à 50 km/h), soit 24 à 42 m par tick.
- **Virages** : le cap est perturbé par un petit bruit aléatoire, et le changement de cap est limité à 25° par tick. Il n'y a donc ni téléportation ni demi-tour brutal.
- **Rester dans la zone** : au-delà de 80 % du rayon, le véhicule oriente progressivement son cap vers le centre.

## Véhicules de démo

Un véhicule sur trois (`DEMO_MODULO = 3`, selon l'ordre de découverte) sort volontairement de sa zone pour déclencher des alertes, puis revient. Les autres restent dans leur zone.

```mermaid
stateDiagram-v2
    [*] --> DANS_ZONE
    DANS_ZONE --> SORTIE: après 45 à 90 s
    SORTIE --> DEHORS: distance > 130 % du rayon
    DEHORS --> RETOUR: après 15 à 30 s
    RETOUR --> DANS_ZONE: distance < 50 % du rayon
```

- **SORTIE** et **RETOUR** : vitesse plus élevée (18 à 22 m/s) pour que la démo soit visible rapidement.
- **DEHORS** : le véhicule continue de rouler hors de la zone.
- Les durées sont tirées aléatoirement à chaque cycle.

## Paramètres

Les constantes se modifient en tête de [SimulateurApp.java](SimulateurApp.java) :

| Constante | Valeur | Signification |
|---|---|---|
| `BASE_URL_DEFAUT` | `http://127.0.0.1:8080` | URL du backend par défaut |
| `REFRESH_SECONDES` | 30 | Période de récupération des véhicules |
| `TICK_SECONDES` | 3 | Période de déplacement et d'envoi |
| `DEMO_MODULO` | 3 | Un véhicule sur N est un véhicule de démo |

## Dépannage

- `SIMULATEUR_API_KEY introuvable` : pas de `.env.properties` dans le dossier courant (lancer depuis la racine) et pas de variable d'environnement.
- `Erreur (rafraîchissement) : ... HTTP 401` : clé différente de celle du backend (une variable `$env:SIMULATEUR_API_KEY` restée dans l'un des terminaux est prioritaire sur le fichier : `Remove-Item Env:SIMULATEUR_API_KEY`).
- `... HTTP 503` : le backend n'a pas de `SIMULATEUR_API_KEY`.
- `... HTTP 404` : le backend ne tourne pas avec le profil `websocket-demo`.
- `Erreur (rafraîchissement) : ...` (autre) : backend injoignable.
- Aucun véhicule simulé : vérifier qu'ils sont actifs et que leur flotte a un centre et un rayon.

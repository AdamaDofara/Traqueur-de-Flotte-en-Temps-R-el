# Traqueur de flotte — front React

Vite + React 19, JavaScript (JSX), react-router, axios, Leaflet, STOMP (`@stomp/stompjs`).
Cible PC uniquement pour l'instant (1280-1440 px) ; version mobile prévue plus tard.
Conventions, design tokens et routes : voir `CLAUDE.md` à la racine. Routes manquantes côté back : `BACKEND_TODO.md`.

## Lancer

```powershell
npm install
npm run dev        # http://localhost:5173, proxy /api, /flottes et /ws vers http://localhost:8080
npm run build
npm run lint
```

Le back doit tourner avec le profil `websocket-demo` (sinon pas de WebSocket ni de géorepérage).

## Mode simulé

```powershell
$env:VITE_MOCK_REALTIME = "true"; npm run dev
```

Les hooks `useDriverSocket` et `useFleetSocket` gardent la même interface mais ne se connectent pas :
positions et alertes sont simulées dans le navigateur (`src/realtime/simulation.js`).
La connexion, le véhicule et l'historique viennent toujours du back.

## Organisation

| Dossier | Contenu |
|---|---|
| `src/api/` | Un fichier par ressource du back (noms de champs identiques aux DTO) |
| `src/auth/` | Session (localStorage), `AuthProvider`, `useAuth`, `RequireRole` |
| `src/realtime/` | Client STOMP, `useDriverSocket`, `useFleetSocket`, trajets en mémoire (200 points / véhicule), simulation |
| `src/components/` | `FleetMap`, `StatusChip`, `ConducteurNav`, `AlertTakeover`, `AuthLayout`, `Icon`, `ui/` (Champ, Bouton, Message, états) |
| `src/conducteur/` | Espace conducteur (PC, menu latéral) : données partagées, mise en page, pages Tableau de bord / Mes alertes / Mon profil |
| `src/pages/` | Connexion, inscription, pages d'attente des autres espaces |

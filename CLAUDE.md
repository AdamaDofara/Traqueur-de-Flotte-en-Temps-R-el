# Traqueur de flotte en temps réel — Front React (projet AI13, UTC)

## Contexte
Application de suivi de véhicules en temps réel avec zone autorisée (geofencing circulaire) et alertes de sortie de zone.
Le back Spring Boot existe déjà dans ce dépôt (`src/main/java/traqueur_flotte`), simulateur compris. Tu crées le front dans `frontend/`.
Ne modifie pas le back sans demander. Si une route manque, crée un mock côté front et note-la dans `frontend/BACKEND_TODO.md`.
Avant d'écrire les appels API, lis les DTO et contrôleurs du back pour utiliser les noms de champs exacts.

## Stack
- Vite + React 18, JavaScript (JSX), react-router-dom v6, axios
- Carte : leaflet + react-leaflet (tuiles OpenStreetMap)
- Temps réel : @stomp/stompjs (+ sockjs-client si le back utilise SockJS)
- Style : CSS Modules + variables CSS globales. Pas de librairie UI.
- Polices Google Fonts : Inter (texte), Space Grotesk (titres, chiffres clés), JetBrains Mono (immatriculations, coordonnées)

## Proxy de dev (pas de CORS côté back)
Dans `vite.config.js`, proxy de `/api`, `/flottes` et de l'endpoint WebSocket (avec `ws: true`) vers `http://localhost:8080`.

## Lancement local (secrets dans `.env.properties`, pas de `$env:`)
- Une fois : `Copy-Item .env.example.properties .env.properties` à la racine (fichier ignoré par git), puis renseigner `JWT_SECRET` (Base64 ≥ 32 octets, commande de génération dans le fichier) et `SIMULATEUR_API_KEY`.
- Depuis la racine (les deux lisent `.env.properties` dans le dossier de lancement ; une variable d'environnement du même nom reste prioritaire) : back `.\mvnw spring-boot:run "-Dspring-boot.run.profiles=websocket-demo"` (MySQL démarré), simulateur `java .\simulateur\SimulateurApp.java`, front `cd frontend; npm run dev`.

## Design tokens (`src/styles/tokens.css`)
- Fond : #F4F6F8 ; surface : #FFFFFF ; bordure : #E2E6EB ; texte : #0F1B2D ; texte secondaire : #4A5668 ; texte discret : #5F6B7A
- Accent / zone / « dans la zone » : #1D5FD1 (fond clair #E8EFFC, texte foncé #123F91)
- Alerte / « hors zone » : #C2410C (fond #FDEEE6, texte #9A3412)
- Actif : point vert #16A34A ; inactif : #9AA5B1
- Espace gestionnaire : menu #0F1B2D, élément actif #1F3354, badge bleu (#DCE6F8 / #123F91)
- Espace administrateur : menu #1E1838, élément actif #3A2D6B, badge violet (#E9E3FF / #4C1D95), bandeau « Lecture seule » (#F1EDFF / bordure #D9CFFB)
- Espace conducteur : PC, menu latéral vert d'eau #0F3B37, élément actif #1B5751, badge vert d'eau (#DDF3EF / #0F5F58)
- Rayons : 8 px (champs, boutons), 12 px (cartes). Zones cliquables ≥ 44 px. Icônes SVG au trait, pas d'emoji.
- La zone est toujours un cercle bleu en pointillés ; l'orange signifie toujours une alerte (bordure d'alerte #F6C9B0).

## Rôles et routage
Trois rôles (enum `Role`) : GESTIONNAIRE, CONDUCTEUR, ADMINISTRATEUR. Une seule page de connexion.
`POST /api/users/connexion` renvoie `{ accessToken, expiresIn, utilisateur }`, où `utilisateur.role` décide de l'espace.
- AuthContext : token et utilisateur dans le localStorage ; intercepteur axios qui ajoute `Authorization: Bearer`. Sur 401 (JWT de 24 heure, pas de refresh), on déconnecte et on renvoie vers /connexion.
- `<RequireRole role="…">` protège chaque espace.
- Routes :
  - Commun : `/connexion`, `/inscription`
  - Gestionnaire : `/gestion` (tableau de bord), `/gestion/carte`, `/gestion/vehicules`, `/gestion/conducteurs`, `/gestion/zone`, `/gestion/alertes`
  - Conducteur : `/conducteur`, `/conducteur/alertes`, `/conducteur/profil`
  - Admin : `/admin` (supervision), `/admin/carte`, `/admin/alertes`, `/admin/utilisateurs`

## Modèle (à vérifier dans le back)
- Flotte : id, nom, gestionnaireId, centreLatitude, centreLongitude, rayonMetres (zone facultative). 2 flottes maximum par gestionnaire.
- Vehicule : id, immatriculation, type (VOITURE | CAMION | MOTO), actif, flotteId, conducteurId (un conducteur = un seul véhicule). Un véhicule sans conducteur n'est pas simulé.
- Alerte : horodatageSortie, latitudeSortie, longitudeSortie, puis horodatageEntree, latitudeEntree, longitudeEntree au retour en zone. Si l'entrée est vide, l'alerte est « En cours ».
- Pas de lien direct gestionnaire ↔ conducteur : les conducteurs d'un gestionnaire sont ceux des véhicules de ses flottes. Le conducteur crée lui-même son compte à l'inscription.

## API (`src/api/`, un fichier par ressource) — détail des routes, rôles et erreurs dans `frontend/BACKEND_TODO.md`
Erreurs : corps `{ erreur }` partout (sauf 401 de Spring Security, sans corps), avec `champ` en plus quand l'erreur porte sur un champ précis (aujourd'hui les deux routes de profil) : l'afficher sous ce champ (`champErreur` dans `client.js`). Dates en ISO UTC avec `Z`. « JWT » = l'utilisateur est lu dans le jeton. Toutes les routes exigent le jeton, sauf inscription, connexion, déconnexion, mot de passe oublié / réinitialisation ; un compte désactivé reçoit 403.
- users (`users.js`) : POST /api/users/inscription {nom, prenom, email, motDePasse (8 caractères min.), role, telephone?} ; POST /api/users/connexion ; POST /api/users/deconnexion ; POST /api/users/mot-de-passe-oublie ; POST /api/users/reinitialiser-mot-de-passe ; GET /api/users/{id} (soi-même) ; PUT /api/users/{id} {nom, prenom, email, telephone?} (soi-même ; téléphone absent = conservé, "" = effacé ; rôle et actif jamais modifiés ; 400 champ nom/prenom/email, 409 champ email/telephone) ; PUT /api/users/{id}/mot-de-passe {motDePasseActuel, nouveauMotDePasse} (soi-même, `changerMotDePasse` → 200 {message} ; 400 champ motDePasseActuel ou nouveauMotDePasse ; ancien nom ancienMotDePasse accepté) ; DELETE /api/users/{id} (soi-même ou admin) ; GET /api/users (admin, `getUtilisateurs`, avec actif) ; GET /api/users/conducteurs?email= (gestionnaire, admin → {id, prenom, nom, email, telephone, actif, vehiculeId, immatriculation}) ; PATCH /api/users/{id}/actif {actif} (admin, pas son propre compte ; pour un conducteur, son véhicule passe à actif=false / true sans être dissocié)
- flottes (`flottes.js`) : GET /flottes (admin : toutes, gestionnaire : les siennes) ; GET /flottes/gestionnaire/{id} (soi-même ou admin) ; GET /flottes/{id} (zone + véhicules avec conducteur + nombreVehiculesActifs) ; POST /flottes (gestionnaire, JWT) ; PUT /flottes/{id} {nom, centreLatitude, centreLongitude, rayonMetres} (propriétaire, JWT ; zone à null = supprimée) ; DELETE /flottes/{id} (propriétaire ; supprime véhicules et alertes, dissocie les conducteurs). FlotteDTO : + gestionnairePrenom, gestionnaireNom, nombreVehicules, nombreVehiculesActifs
- vehicules (`vehicules.js`) : GET /api/vehicules/flotte/{flotteId} ; GET, PUT, DELETE /api/vehicules/{id} (DELETE supprime aussi ses alertes) ; POST /api/vehicules {immatriculation, type, flotteId} ; PUT /api/vehicules/{id}/conducteur {conducteurId} (409 si le véhicule a déjà un conducteur) ; DELETE /api/vehicules/{id}/conducteur ; GET /api/vehicules/conducteur/{id} (le conducteur, JWT). Lecture : gestionnaire de la flotte ou admin ; écriture : gestionnaire de la flotte seulement (admin → 403). VehiculeResponseDTO : + conducteurPrenom, conducteurNom
- alertes (`alertes.js`) : GET /api/flottes/{id}/alertes (propriétaire, admin) ; GET /api/vehicules/{id}/alertes (propriétaire, admin) ; GET /api/conducteurs/{id}/alertes (le conducteur) ; GET /api/alertes (admin). AlerteResponseDTO : + immatriculation, flotteId, flotteNom, conducteurId/Prenom/Nom, gestionnaireId/Prenom/Nom
- positions : GET /api/flottes/{id}/positions → PositionGpsMessage[] (avec vitesseKmh)
- suppressions (`suppressions.js`) : résumé de ce qu'emporte une suppression, pour `<SuppressionFlotteDialog>` / `<SuppressionVehiculeDialog>` (sur `<ConfirmDialog>`)

## Reste côté back (voir `frontend/BACKEND_TODO.md`)
Sécurité faite (⑧). Reste : historique des positions ; origines autorisées sur /ws. Plus aucun mock côté front : si une route manque, la créer en mock dans `src/api/mocks/` avec un `// TODO back` et la noter dans BACKEND_TODO.md.

## Temps réel
Le simulateur est implémenté dans la branche. Lis son code et la config WebSocket/STOMP avant de coder le temps réel : endpoint de connexion, topics publiés, format exact des messages de position et d'alerte.
Prévu à l'origine (à confirmer dans le code) : `/topic/flotte/{id}` pour le gestionnaire et l'admin (messages POSITION et ALERTE) ; `/topic/conducteur/{id}/alertes` pour le conducteur (et la position du conducteur sur un topic dédié, à définir).
- Hooks : `useFleetSocket(flotteId)` → `{ positions, alerts, status }` et `useDriverSocket(conducteurId, vehiculeId)` → `{ position, alerte, status }`.
- Garder un mode simulé (`VITE_MOCK_REALTIME=true`) avec la même interface. Zone de test : centre 49.4179, 2.8261 (Compiègne), rayon 3 000 m.
- `status` : connecté / reconnexion → bandeau « Connexion temps réel perdue », reconnexion automatique.

## Écrans
Composants partagés : `<Sidebar active>` (gestionnaire), `<AdminNav active>`, `<ConducteurNav active>`, `<FleetMap readOnly? mode="live|edit">`, `<VehicleList>`, `<StatCard>`, `<StatusChip>`, `<AlertToast>`, `<AlertTakeover>`, `<AlertTable showOwner?>`, `<ConfirmDialog>`, `<FormulaireProfil utilisateur onSucces onAnnuler>` et `<FormulaireMotDePasse utilisateurId>` (formulaires de compte pour tous les rôles, erreurs placées grâce à `champ`).
Cible PC uniquement pour l'instant ; menu latéral par rôle (gestionnaire bleu nuit, conducteur vert d'eau, administrateur violet) ; version mobile prévue plus tard.
Largeur de référence 1280-1440 px ; aucune page n'est limitée à une colonne étroite. Chaque espace : menu à gauche (248 px) et contenu fluide (padding 24-28 px, fond #F4F6F8) ; sous 768 px, le menu passe au-dessus du contenu.

### Commun
- Connexion : colonne gauche sombre avec une illustration de zone ; à droite, e-mail, mot de passe, « Mot de passe oublié ? », bouton « Se connecter », lien « Créer un compte ». Erreurs : 401 identifiants, 403 compte inactif.
- Inscription : même format que la connexion (colonne gauche sombre avec l'illustration, formulaire à droite, 400 px max.) ; choix du rôle Conducteur / Gestionnaire ; prénom, nom, e-mail, téléphone (facultatif), mot de passe (8 caractères min.), prénom et nom côte à côte ; bouton « Créer mon compte », lien « Déjà un compte ? Se connecter ». Message : « Votre gestionnaire vous associera ensuite à un véhicule avec cette adresse e-mail. »

### Gestionnaire
1. Tableau de bord : 4 StatCard (véhicules actifs x/y, hors zone en ce moment, alertes aujourd'hui, conducteurs associés) ; cartes « Mes flottes » (nom, zone ou « Aucune zone définie », véhicules / actifs / alertes 24 h, boutons « Ouvrir la carte » et « Véhicules ») ; bloc « Dernières alertes ». Bouton « Créer une flotte » désactivé à 2 flottes, avec la mention « 2 flottes maximum ».
2. Carte en direct : en-tête avec le nom de la flotte, la pastille temps réel et « N actifs sur M » ; à gauche, la liste des véhicules (recherche, cases à cocher pour filtrer la carte, statut Dans la zone / Hors zone / Non suivi, vitesse) ; à droite, la carte Leaflet avec le cercle de zone, les marqueurs bleus ou orange, une popup (immatriculation, conducteur, vitesse, position, heure de mise à jour) et une légende. À la réception d'une alerte : toast orange « Sortie de zone · IMMAT » avec les boutons « Localiser » et « Journal des alertes ».
3. Véhicules : tableau (immatriculation, type, conducteur, état, zone, dernière position) ; un clic ouvre la fiche à droite (conducteur associé avec « Dissocier », ou champ e-mail + « Associer » si le véhicule n'a pas de conducteur ; alertes liées avec sortie et retour ; boutons Modifier / Supprimer). Bouton « Ajouter un véhicule » qui ouvre une modale (immatriculation, type).
4. Conducteurs : tableau des conducteurs des véhicules de mes flottes (nom, contact, véhicule + flotte, « Dissocier ») ; formulaire « Associer un conducteur » (e-mail du compte, Rechercher, puis choix d'un véhicule sans conducteur). Erreurs : aucun compte avec cet e-mail, conducteur déjà associé.
5. Zone autorisée : carte (un clic place le centre) avec le cercle qui suit le rayon ; panneau avec latitude, longitude, rayon en mètres (champ + curseur 0–6 000) ; si le rayon est ≤ 0, message d'erreur et bouton désactivé ; boutons « Enregistrer la zone », « Annuler », « Supprimer la zone ».
6. Journal des alertes : filtres flotte / véhicule / période ; tableau (sortie, retour en zone ou « En cours », véhicule, conducteur, flotte, position de sortie) trié du plus récent au plus ancien ; pagination.

### Conducteur (PC, menu latéral vert d'eau)
`<ConducteurNav active>` sur le modèle de `<Sidebar>` : logo, badge « Conducteur », liens Tableau de bord / Mes alertes (pastille orange = alertes en cours) / Mon profil, en bas avatar + nom + « Se déconnecter ».
1. Tableau de bord (`/conducteur`), même structure que « Carte en direct » : petit texte « Flotte · IMMAT », H1 « Ma position en direct », pastilles « Temps réel · il y a N s » et dans/hors zone ; carte (640 px de haut, zone, marqueur, trajet, légende) et panneau de 340 px (statut, vitesse, heure de mise à jour, coordonnées, « Mon véhicule », « Dernières alertes » (3 max)). État « Votre gestionnaire ne vous a pas encore associé à un véhicule » si aucun véhicule.
2. Alerte reçue : fenêtre modale centrée (fond blanc, bordure #F6C9B0, triangle orange, « Vous avez quitté la zone autorisée », heure, véhicule, vitesse, « Votre gestionnaire a été prévenu », « J'ai compris ») ; ensuite bandeau orange clair (#FDEEE6 / #9A3412) en haut du contenu tant que l'alerte est en cours. Vibration si disponible.
3. Mes alertes : tableau du journal (sortie, retour en zone ou chip « En cours », durée, véhicule, position de sortie), du plus récent au plus ancien, pagination.
4. Mon profil : carte blanche (nom, e-mail, téléphone, rôle) + « Se déconnecter » ; « Modifier » passe la carte en `<FormulaireProfil>` (après enregistrement : `majUtilisateur`, le menu suit) ; carte « Mot de passe » avec `<FormulaireMotDePasse>`.

### Administrateur (consultation seule sur les flottes)
1. Supervision : StatCard (flottes, gestionnaires, véhicules actifs, alertes en cours) ; tableau de toutes les flottes (flotte, gestionnaire, actifs/total, zone, alertes en cours, « Voir en direct »). Aucun bouton de création ni de modification.
2. Carte en direct : même `<FleetMap readOnly>`, sélecteur avec toutes les flottes, bandeau « Lecture seule », pas de toast, pastille « N alertes en cours ».
3. Toutes les alertes : même `<AlertTable showOwner>`, avec une colonne « Flotte · gestionnaire » et un filtre par gestionnaire.
4. Utilisateurs : StatCard ; tableau (nom, e-mail, badge de rôle coloré, statut, bouton Activer / Désactiver, désactivé pour son propre compte).

## Règles de travail
- Une étape = un commit ; `npm run build` doit passer à chaque étape.
- Accessibilité : labels sur les champs, aria-label sur les boutons-icônes, contraste suffisant, zones cliquables ≥ 44 px.
- États à toujours gérer : chargement, liste vide, erreur, connexion temps réel perdue.
- À la fin de chaque étape : liste des fichiers créés, comment tester, points à vérifier côté back.

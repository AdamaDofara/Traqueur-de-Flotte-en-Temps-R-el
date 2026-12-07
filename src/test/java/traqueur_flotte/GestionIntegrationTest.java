package traqueur_flotte;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import traqueur_flotte.DTO.PositionGpsMessage;
import traqueur_flotte.DTO.PositionGpsRequest;
import traqueur_flotte.DTO.UserResponseDTO;
import traqueur_flotte.model.Alerte;
import traqueur_flotte.model.Flotte;
import traqueur_flotte.model.Role;
import traqueur_flotte.model.TypeVehicule;
import traqueur_flotte.model.User;
import traqueur_flotte.model.Vehicule;
import traqueur_flotte.repository.AlerteRepository;
import traqueur_flotte.repository.FlotteRepository;
import traqueur_flotte.repository.UserRepository;
import traqueur_flotte.repository.VehiculeRepository;
import traqueur_flotte.security.JwtService;
import traqueur_flotte.services.PositionService;

/**
 * Routes de gestion (véhicules, flottes, alertes, comptes) : codes HTTP et messages d'erreur.
 * Mêmes propriétés et même profil que SuiviFlotteIntegrationTest, pour partager le contexte Spring.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "spring.datasource.url=jdbc:h2:mem:suivi-flotte-test;DB_CLOSE_DELAY=-1",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.datasource.username=sa",
                "spring.datasource.password=",
                "spring.jpa.hibernate.ddl-auto=create-drop",
                "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
                "spring.jpa.show-sql=false",
                "JWT_SECRET=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
                "SIMULATEUR_API_KEY=cle-simulateur-test"
        }
)
@ActiveProfiles("websocket-demo")
class GestionIntegrationTest {

    private static final long ID_INEXISTANT = 987_654_321L;

    @Autowired
    private VehiculeRepository vehiculeRepository;

    @Autowired
    private FlotteRepository flotteRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AlerteRepository alerteRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PositionService positionService;

    @MockitoBean(name = "brokerMessagingTemplate", enforceOverride = true)
    private SimpMessagingTemplate messagerie;

    @LocalServerPort
    private int port;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    private User gestionnaire;
    private User conducteur;
    private Flotte flotte;
    private Vehicule vehicule;

    @BeforeEach
    void preparerDonnees() {
        gestionnaire = creerCompte(Role.GESTIONNAIRE);
        conducteur = creerCompte(Role.CONDUCTEUR);
        flotte = creerFlotte(gestionnaire, "Flotte gestion " + UUID.randomUUID());
        vehicule = creerVehicule(flotte, conducteur);
    }

    // ---------------------------------------------------------------- ① erreurs lisibles

    @Test
    void vehiculeIntrouvableRenvoie404Lisible() throws Exception {
        HttpResponse<String> reponse = appeler("GET", "/api/vehicules/" + ID_INEXISTANT, null, null);

        assertEquals(404, reponse.statusCode());
        assertErreur(reponse, "Véhicule introuvable.");

        assertEquals(404, appeler("PUT", "/api/vehicules/" + ID_INEXISTANT, null,
                "{\"immatriculation\":\"XX-001-XX\",\"type\":\"VOITURE\"}").statusCode());
        assertEquals(404, appeler("DELETE", "/api/vehicules/" + ID_INEXISTANT, null, null).statusCode());
        assertEquals(404, appeler("DELETE", "/api/vehicules/" + ID_INEXISTANT + "/conducteur", null, null)
                .statusCode());
    }

    @Test
    void creationDeVehiculeValideLesChamps() throws Exception {
        HttpResponse<String> sansImmatriculation = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"  \",\"type\":\"VOITURE\",\"flotteId\":" + flotte.getId() + "}");
        assertEquals(400, sansImmatriculation.statusCode());
        assertErreur(sansImmatriculation, "L'immatriculation est obligatoire.");

        HttpResponse<String> sansType = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"flotteId\":" + flotte.getId() + "}");
        assertEquals(400, sansType.statusCode());
        assertErreur(sansType, "Le type du véhicule est obligatoire (VOITURE, CAMION ou MOTO).");

        HttpResponse<String> sansFlotte = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"MOTO\"}");
        assertEquals(400, sansFlotte.statusCode());
        assertErreur(sansFlotte, "La flotte du véhicule est obligatoire.");

        HttpResponse<String> flotteInconnue = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"MOTO\",\"flotteId\":"
                        + ID_INEXISTANT + "}");
        assertEquals(404, flotteInconnue.statusCode());
        assertErreur(flotteInconnue, "Flotte introuvable.");

        HttpResponse<String> doublon = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"MOTO\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Cette immatriculation est déjà utilisée.");

        HttpResponse<String> typeInconnu = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"AVION\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(400, typeInconnu.statusCode());
        assertErreur(typeInconnu, "Corps de requête invalide ou mal formé.");

        HttpResponse<String> cree = appeler("POST", "/api/vehicules", null,
                "{\"immatriculation\":\" " + immatriculation() + " \",\"type\":\"MOTO\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(201, cree.statusCode());
    }

    @Test
    void modificationRefuseUneImmatriculationDejaPrise() throws Exception {
        Vehicule autre = creerVehicule(flotte, null);

        HttpResponse<String> doublon = appeler("PUT", "/api/vehicules/" + autre.getId(), null,
                "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"CAMION\"}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Cette immatriculation est déjà utilisée.");

        HttpResponse<String> memeImmatriculation = appeler("PUT", "/api/vehicules/" + autre.getId(), null,
                "{\"immatriculation\":\"" + autre.getImmatriculation() + "\",\"type\":\"CAMION\"}");
        assertEquals(200, memeImmatriculation.statusCode());
    }

    @Test
    void associationRenvoieDesErreursLisibles() throws Exception {
        Vehicule libre = creerVehicule(flotte, null);
        String route = "/api/vehicules/" + libre.getId() + "/conducteur";

        HttpResponse<String> sansConducteur = appeler("PUT", route, null, "{}");
        assertEquals(400, sansConducteur.statusCode());
        assertErreur(sansConducteur, "Le conducteur à associer est obligatoire.");

        HttpResponse<String> inconnu = appeler("PUT", route, null, "{\"conducteurId\":" + ID_INEXISTANT + "}");
        assertEquals(404, inconnu.statusCode());
        assertErreur(inconnu, "Utilisateur introuvable.");

        HttpResponse<String> pasConducteur = appeler("PUT", route, null,
                "{\"conducteurId\":" + gestionnaire.getId() + "}");
        assertEquals(400, pasConducteur.statusCode());
        assertErreur(pasConducteur, "Cet utilisateur n'est pas un conducteur.");

        HttpResponse<String> dejaAssocie = appeler("PUT", route, null,
                "{\"conducteurId\":" + conducteur.getId() + "}");
        assertEquals(409, dejaAssocie.statusCode());
        assertErreur(dejaAssocie, "Ce conducteur est déjà associé au véhicule "
                + vehicule.getImmatriculation() + ".");

        User nouveau = creerCompte(Role.CONDUCTEUR);
        HttpResponse<String> vehiculeOccupe = appeler("PUT", "/api/vehicules/" + vehicule.getId() + "/conducteur",
                null, "{\"conducteurId\":" + nouveau.getId() + "}");
        assertEquals(409, vehiculeOccupe.statusCode());
        assertErreur(vehiculeOccupe, "Ce véhicule a déjà un conducteur. Dissociez-le d'abord.");
        // Le conducteur en place n'a pas été remplacé.
        assertEquals(vehicule.getId(),
                vehiculeRepository.findByConducteurId(conducteur.getId()).orElseThrow().getId());

        HttpResponse<String> associe = appeler("PUT", route, null, "{\"conducteurId\":" + nouveau.getId() + "}");
        assertEquals(200, associe.statusCode());
        assertTrue(associe.body().contains("\"conducteurId\":" + nouveau.getId()));
    }

    @Test
    void parametresEtCorpsInvalidesRenvoient400Lisible() throws Exception {
        HttpResponse<String> identifiant = appeler("GET", "/api/vehicules/abc", null, null);
        assertEquals(400, identifiant.statusCode());
        assertErreur(identifiant, "Paramètre « id » invalide.");

        HttpResponse<String> corps = appeler("POST", "/api/vehicules", null, "{pas du json");
        assertEquals(400, corps.statusCode());
        assertErreur(corps, "Corps de requête invalide ou mal formé.");

        HttpResponse<String> parametre = appeler("POST", "/flottes", null, "{\"nom\":\"Sans gestionnaire\"}");
        assertEquals(400, parametre.statusCode());
        assertErreur(parametre, "Paramètre « gestionnaireId » obligatoire.");
    }

    @Test
    void erreursDesFlottesOntUnMessageLisible() throws Exception {
        HttpResponse<String> doublon = appeler("POST", "/flottes?gestionnaireId=" + gestionnaire.getId(), null,
                "{\"nom\":\"" + flotte.getNom() + "\"}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Une flotte avec ce nom existe déjà");

        HttpResponse<String> introuvable = appeler("GET",
                "/flottes/" + ID_INEXISTANT + "?utilisateurId=" + gestionnaire.getId(), null, null);
        assertEquals(404, introuvable.statusCode());
        assertErreur(introuvable, "Flotte introuvable");
    }

    // ---------------------------------------------------------------- ② dates des alertes

    @Test
    void horodatagesDesAlertesSontEnUtcAvecZ() throws Exception {
        creerAlerte(vehicule, conducteur,
                LocalDateTime.of(2026, 3, 14, 9, 26, 53),
                LocalDateTime.of(2026, 3, 14, 9, 40, 0));
        creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 3, 15, 8, 0, 0), null);

        String alertesConducteur = appeler("GET", "/api/conducteurs/" + conducteur.getId() + "/alertes",
                creerJeton(conducteur), null).body();
        assertTrue(alertesConducteur.contains("\"horodatageSortie\":\"2026-03-15T08:00:00Z\""),
                alertesConducteur);
        assertTrue(alertesConducteur.contains("\"horodatageEntree\":null"), alertesConducteur);
        assertTrue(alertesConducteur.contains("\"horodatageSortie\":\"2026-03-14T09:26:53Z\""),
                alertesConducteur);
        assertTrue(alertesConducteur.contains("\"horodatageEntree\":\"2026-03-14T09:40:00Z\""),
                alertesConducteur);

        String alertesFlotte = appeler("GET", "/api/flottes/" + flotte.getId() + "/alertes",
                creerJeton(gestionnaire), null).body();
        assertTrue(alertesFlotte.contains("\"horodatageSortie\":\"2026-03-14T09:26:53Z\""), alertesFlotte);
    }

    // ---------------------------------------------------------------- ③ vitesse

    @Test
    void vitesseFournieEstDiffuseeEtConservee() throws Exception {
        PositionGpsMessage message = positionService.preparerPositionSimulee(
                new PositionGpsRequest(vehicule.getId(), 48.1, 2.1, 42.46)
        ).message();
        assertEquals(42.5, message.vitesseKmh());
        assertEquals(42.5, vehiculeRepository.findById(vehicule.getId()).orElseThrow().getDerniereVitesseKmh());

        String vehiculeConducteur = appeler("GET", "/api/vehicules/conducteur/" + conducteur.getId(),
                creerJeton(conducteur), null).body();
        assertTrue(vehiculeConducteur.contains("\"derniereVitesseKmh\":42.5"), vehiculeConducteur);

        String positions = appeler("GET", "/api/flottes/" + flotte.getId() + "/positions",
                creerJeton(gestionnaire), null).body();
        assertTrue(positions.contains("\"vitesseKmh\":42.5"), positions);
    }

    @Test
    void simulateurTransmetSaVitesse() throws Exception {
        // Format exact envoyé par simulateur/SimulateurApp.java.
        String lot = "[{\"vehiculeId\":" + vehicule.getId()
                + ",\"latitude\":48.100000,\"longitude\":2.100000,\"vitesseKmh\":41.3,"
                + "\"timestamp\":\"2026-12-01T19:32:20Z\"}]";

        HttpResponse<String> sansCle = appeler("POST", "/api/simulateur/positions", null, lot);
        assertEquals(401, sansCle.statusCode());

        HttpRequest requete = HttpRequest.newBuilder(
                        URI.create("http://127.0.0.1:" + port + "/api/simulateur/positions"))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .header("X-Simulateur-Key", "cle-simulateur-test")
                .POST(HttpRequest.BodyPublishers.ofString(lot))
                .build();
        HttpResponse<String> reponse = httpClient.send(requete, HttpResponse.BodyHandlers.ofString());

        assertEquals(200, reponse.statusCode());
        assertTrue(reponse.body().contains("\"accepte\":true"), reponse.body());
        assertEquals(41.3, vehiculeRepository.findById(vehicule.getId()).orElseThrow().getDerniereVitesseKmh());
    }

    @Test
    void vitesseCalculeeQuandElleManqueOuEstAberrante() {
        // 100 m vers le nord en 10 s : 36 km/h (un peu moins, le temps du test s'ajoute à l'écart).
        placerPositionPrecedente(48.1, 2.1, 10);
        Double calculee = positionService.preparerPositionSimulee(
                new PositionGpsRequest(vehicule.getId(), 48.1 + 100 / 111_195.0, 2.1)
        ).message().vitesseKmh();
        assertVitesseProcheDe36(calculee);

        placerPositionPrecedente(48.1, 2.1, 10);
        Double corrigee = positionService.preparerPositionSimulee(
                new PositionGpsRequest(vehicule.getId(), 48.1 + 100 / 111_195.0, 2.1, 900.0)
        ).message().vitesseKmh();
        assertVitesseProcheDe36(corrigee);

        placerPositionPrecedente(48.1, 2.1, 600);
        assertNull(positionService.preparerPositionSimulee(
                new PositionGpsRequest(vehicule.getId(), 48.1 + 100 / 111_195.0, 2.1)
        ).message().vitesseKmh());
    }

    // ---------------------------------------------------------------- ④ noms et compteurs

    @Test
    void flottesIndiquentGestionnaireEtCompteurs() throws Exception {
        creerVehicule(flotte, null);

        String flottes = appeler("GET", "/flottes/gestionnaire/" + gestionnaire.getId(), null, null).body();
        assertTrue(flottes.contains("\"gestionnairePrenom\":\"Camille\""), flottes);
        assertTrue(flottes.contains("\"gestionnaireNom\":\"Martin\""), flottes);
        assertTrue(flottes.contains("\"nombreVehicules\":2"), flottes);
        assertTrue(flottes.contains("\"nombreVehiculesActifs\":1"), flottes);

        String detail = appeler("GET", "/flottes/" + flotte.getId() + "?utilisateurId=" + gestionnaire.getId(),
                null, null).body();
        assertTrue(detail.contains("\"gestionnaireNom\":\"Martin\""), detail);
        assertTrue(detail.contains("\"conducteurId\":" + conducteur.getId()), detail);
        assertTrue(detail.contains("\"conducteurPrenom\":\"Thomas\""), detail);
        assertTrue(detail.contains("\"conducteurNom\":\"Leroy\""), detail);
    }

    @Test
    void vehiculesIndiquentLeNomDuConducteur() throws Exception {
        String vehicules = appeler("GET", "/api/vehicules/flotte/" + flotte.getId(), null, null).body();
        assertTrue(vehicules.contains("\"conducteurPrenom\":\"Thomas\""), vehicules);
        assertTrue(vehicules.contains("\"conducteurNom\":\"Leroy\""), vehicules);

        String detail = appeler("GET", "/api/vehicules/" + vehicule.getId(), null, null).body();
        assertTrue(detail.contains("\"conducteurNom\":\"Leroy\""), detail);
    }

    @Test
    void alertesIndiquentVehiculeFlotteConducteurEtGestionnaire() throws Exception {
        creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 4, 1, 10, 0), null);

        String alertes = appeler("GET", "/api/flottes/" + flotte.getId() + "/alertes",
                creerJeton(gestionnaire), null).body();
        assertTrue(alertes.contains("\"immatriculation\":\"" + vehicule.getImmatriculation() + "\""), alertes);
        assertTrue(alertes.contains("\"flotteId\":" + flotte.getId()), alertes);
        assertTrue(alertes.contains("\"flotteNom\":\"" + flotte.getNom() + "\""), alertes);
        assertTrue(alertes.contains("\"conducteurId\":" + conducteur.getId()), alertes);
        assertTrue(alertes.contains("\"conducteurPrenom\":\"Thomas\",\"conducteurNom\":\"Leroy\""), alertes);
        assertTrue(alertes.contains("\"gestionnaireId\":" + gestionnaire.getId()), alertes);
        assertTrue(alertes.contains("\"gestionnairePrenom\":\"Camille\",\"gestionnaireNom\":\"Martin\""),
                alertes);
    }

    // ---------------------------------------------------------------- outils

    private static void assertVitesseProcheDe36(Double vitesseKmh) {
        assertTrue(vitesseKmh != null && vitesseKmh > 28 && vitesseKmh <= 36.1, "Vitesse : " + vitesseKmh);
    }

    private void placerPositionPrecedente(double latitude, double longitude, long ilYaSecondes) {
        Vehicule enBase = vehiculeRepository.findById(vehicule.getId()).orElseThrow();
        enBase.enregistrerPosition(latitude, longitude, Instant.now().minusSeconds(ilYaSecondes), null);
        vehiculeRepository.save(enBase);
    }

    private void assertErreur(HttpResponse<String> reponse, String message) {
        String attendu = "{\"erreur\":\"" + message.replace("\"", "\\\"") + "\"}";
        assertEquals(attendu, reponse.body(), "Corps d'erreur inattendu");
    }

    private HttpResponse<String> appeler(String methode, String chemin, String jeton, String json)
            throws Exception {
        HttpRequest.Builder requete = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + chemin))
                .timeout(Duration.ofSeconds(10))
                .method(methode, json == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json));

        if (json != null) {
            requete.header("Content-Type", "application/json");
        }
        if (jeton != null) {
            requete.header("Authorization", "Bearer " + jeton);
        }

        return httpClient.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    }

    private Alerte creerAlerte(Vehicule concerne, User chauffeur, LocalDateTime sortie, LocalDateTime entree) {
        Alerte alerte = new Alerte();
        alerte.setVehicule(concerne);
        alerte.setConducteur(chauffeur);
        alerte.setHorodatageSortie(sortie);
        alerte.setLatitudeSortie(48.12);
        alerte.setLongitudeSortie(2.1);
        if (entree != null) {
            alerte.setHorodatageEntree(entree);
            alerte.setLatitudeEntree(48.1);
            alerte.setLongitudeEntree(2.1);
        }
        return alerteRepository.save(alerte);
    }

    private Flotte creerFlotte(User proprietaire, String nom) {
        Flotte nouvelleFlotte = new Flotte(nom, 48.1, 2.1, 1_000.0);
        nouvelleFlotte.setGestionnaire(proprietaire);
        return flotteRepository.save(nouvelleFlotte);
    }

    private Vehicule creerVehicule(Flotte proprietaire, User chauffeur) {
        Vehicule nouveau = new Vehicule(immatriculation(), TypeVehicule.VOITURE, chauffeur != null);
        nouveau.setFlotte(proprietaire);
        nouveau.setConducteur(chauffeur);
        return vehiculeRepository.save(nouveau);
    }

    private static String immatriculation() {
        return "GT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private User creerCompte(Role role) {
        User utilisateur = new User();
        utilisateur.setNom(role == Role.GESTIONNAIRE ? "Martin" : "Leroy");
        utilisateur.setPrenom(role == Role.GESTIONNAIRE ? "Camille" : "Thomas");
        utilisateur.setEmail(UUID.randomUUID() + "@example.test");
        utilisateur.setMotDePasse("Fixture-test");
        utilisateur.setRole(role);
        utilisateur.setActif(true);
        return userRepository.save(utilisateur);
    }

    private String creerJeton(User utilisateur) {
        var profil = new UserResponseDTO(
                utilisateur.getId(),
                utilisateur.getNom(),
                utilisateur.getPrenom(),
                utilisateur.getEmail(),
                utilisateur.getTelephone(),
                utilisateur.getRole(),
                utilisateur.isActif()
        );

        return jwtService.generateToken(profil).value();
    }
}

package traqueur_flotte;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
    private String jetonGestion;
    private User conducteur;
    private Flotte flotte;
    private Vehicule vehicule;

    @BeforeEach
    void preparerDonnees() {
        gestionnaire = creerCompte(Role.GESTIONNAIRE);
        jetonGestion = creerJeton(gestionnaire);
        conducteur = creerCompte(Role.CONDUCTEUR);
        flotte = creerFlotte(gestionnaire, "Flotte gestion " + UUID.randomUUID());
        vehicule = creerVehicule(flotte, conducteur);
    }

    // ---------------------------------------------------------------- ① erreurs lisibles

    @Test
    void vehiculeIntrouvableRenvoie404Lisible() throws Exception {
        HttpResponse<String> reponse = appeler("GET", "/api/vehicules/" + ID_INEXISTANT, jetonGestion, null);

        assertEquals(404, reponse.statusCode());
        assertErreur(reponse, "Véhicule introuvable.");

        assertEquals(404, appeler("PUT", "/api/vehicules/" + ID_INEXISTANT, jetonGestion,
                "{\"immatriculation\":\"XX-001-XX\",\"type\":\"VOITURE\"}").statusCode());
        assertEquals(404, appeler("DELETE", "/api/vehicules/" + ID_INEXISTANT, jetonGestion, null).statusCode());
        assertEquals(404, appeler("DELETE", "/api/vehicules/" + ID_INEXISTANT + "/conducteur", jetonGestion, null)
                .statusCode());
    }

    @Test
    void creationDeVehiculeValideLesChamps() throws Exception {
        HttpResponse<String> sansImmatriculation = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"  \",\"type\":\"VOITURE\",\"flotteId\":" + flotte.getId() + "}");
        assertEquals(400, sansImmatriculation.statusCode());
        assertErreur(sansImmatriculation, "L'immatriculation est obligatoire.");

        HttpResponse<String> sansType = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"flotteId\":" + flotte.getId() + "}");
        assertEquals(400, sansType.statusCode());
        assertErreur(sansType, "Le type du véhicule est obligatoire (VOITURE, CAMION ou MOTO).");

        HttpResponse<String> sansFlotte = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"MOTO\"}");
        assertEquals(400, sansFlotte.statusCode());
        assertErreur(sansFlotte, "La flotte du véhicule est obligatoire.");

        HttpResponse<String> flotteInconnue = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"MOTO\",\"flotteId\":"
                        + ID_INEXISTANT + "}");
        assertEquals(404, flotteInconnue.statusCode());
        assertErreur(flotteInconnue, "Flotte introuvable.");

        HttpResponse<String> doublon = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"MOTO\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Cette immatriculation est déjà utilisée.");

        HttpResponse<String> typeInconnu = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\"" + immatriculation() + "\",\"type\":\"AVION\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(400, typeInconnu.statusCode());
        assertErreur(typeInconnu, "Corps de requête invalide ou mal formé.");

        HttpResponse<String> cree = appeler("POST", "/api/vehicules", jetonGestion,
                "{\"immatriculation\":\" " + immatriculation() + " \",\"type\":\"MOTO\",\"flotteId\":"
                        + flotte.getId() + "}");
        assertEquals(201, cree.statusCode());
    }

    @Test
    void modificationRefuseUneImmatriculationDejaPrise() throws Exception {
        Vehicule autre = creerVehicule(flotte, null);

        HttpResponse<String> doublon = appeler("PUT", "/api/vehicules/" + autre.getId(), jetonGestion,
                "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"CAMION\"}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Cette immatriculation est déjà utilisée.");

        HttpResponse<String> memeImmatriculation = appeler("PUT", "/api/vehicules/" + autre.getId(), jetonGestion,
                "{\"immatriculation\":\"" + autre.getImmatriculation() + "\",\"type\":\"CAMION\"}");
        assertEquals(200, memeImmatriculation.statusCode());
    }

    @Test
    void associationRenvoieDesErreursLisibles() throws Exception {
        Vehicule libre = creerVehicule(flotte, null);
        String route = "/api/vehicules/" + libre.getId() + "/conducteur";

        HttpResponse<String> sansConducteur = appeler("PUT", route, jetonGestion, "{}");
        assertEquals(400, sansConducteur.statusCode());
        assertErreur(sansConducteur, "Le conducteur à associer est obligatoire.");

        HttpResponse<String> inconnu = appeler("PUT", route, jetonGestion, "{\"conducteurId\":" + ID_INEXISTANT + "}");
        assertEquals(404, inconnu.statusCode());
        assertErreur(inconnu, "Utilisateur introuvable.");

        HttpResponse<String> pasConducteur = appeler("PUT", route, jetonGestion,
                "{\"conducteurId\":" + gestionnaire.getId() + "}");
        assertEquals(400, pasConducteur.statusCode());
        assertErreur(pasConducteur, "Cet utilisateur n'est pas un conducteur.");

        HttpResponse<String> dejaAssocie = appeler("PUT", route, jetonGestion,
                "{\"conducteurId\":" + conducteur.getId() + "}");
        assertEquals(409, dejaAssocie.statusCode());
        assertErreur(dejaAssocie, "Ce conducteur est déjà associé au véhicule "
                + vehicule.getImmatriculation() + ".");

        User nouveau = creerCompte(Role.CONDUCTEUR);
        HttpResponse<String> vehiculeOccupe = appeler("PUT", "/api/vehicules/" + vehicule.getId() + "/conducteur",
                jetonGestion, "{\"conducteurId\":" + nouveau.getId() + "}");
        assertEquals(409, vehiculeOccupe.statusCode());
        assertErreur(vehiculeOccupe, "Ce véhicule a déjà un conducteur. Dissociez-le d'abord.");
        // Le conducteur en place n'a pas été remplacé.
        assertEquals(vehicule.getId(),
                vehiculeRepository.findByConducteurId(conducteur.getId()).orElseThrow().getId());

        HttpResponse<String> associe = appeler("PUT", route, jetonGestion, "{\"conducteurId\":" + nouveau.getId() + "}");
        assertEquals(200, associe.statusCode());
        assertTrue(associe.body().contains("\"conducteurId\":" + nouveau.getId()));
    }

    @Test
    void parametresEtCorpsInvalidesRenvoient400Lisible() throws Exception {
        HttpResponse<String> identifiant = appeler("GET", "/api/vehicules/abc", jetonGestion, null);
        assertEquals(400, identifiant.statusCode());
        assertErreur(identifiant, "Paramètre « id » invalide.");

        HttpResponse<String> corps = appeler("POST", "/api/vehicules", jetonGestion, "{pas du json");
        assertEquals(400, corps.statusCode());
        assertErreur(corps, "Corps de requête invalide ou mal formé.");
    }

    @Test
    void erreursDesFlottesOntUnMessageLisible() throws Exception {
        HttpResponse<String> doublon = appeler("POST", "/flottes?gestionnaireId=" + gestionnaire.getId(), jetonGestion,
                "{\"nom\":\"" + flotte.getNom() + "\"}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Une flotte avec ce nom existe déjà");

        HttpResponse<String> introuvable = appeler("GET",
                "/flottes/" + ID_INEXISTANT + "?utilisateurId=" + gestionnaire.getId(), jetonGestion, null);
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

        String flottes = appeler("GET", "/flottes/gestionnaire/" + gestionnaire.getId(), jetonGestion, null).body();
        assertTrue(flottes.contains("\"gestionnairePrenom\":\"Camille\""), flottes);
        assertTrue(flottes.contains("\"gestionnaireNom\":\"Martin\""), flottes);
        assertTrue(flottes.contains("\"nombreVehicules\":2"), flottes);
        assertTrue(flottes.contains("\"nombreVehiculesActifs\":1"), flottes);

        String detail = appeler("GET", "/flottes/" + flotte.getId() + "?utilisateurId=" + gestionnaire.getId(),
                jetonGestion, null).body();
        assertTrue(detail.contains("\"gestionnaireNom\":\"Martin\""), detail);
        assertTrue(detail.contains("\"conducteurId\":" + conducteur.getId()), detail);
        assertTrue(detail.contains("\"conducteurPrenom\":\"Thomas\""), detail);
        assertTrue(detail.contains("\"conducteurNom\":\"Leroy\""), detail);
    }

    @Test
    void vehiculesIndiquentLeNomDuConducteur() throws Exception {
        String vehicules = appeler("GET", "/api/vehicules/flotte/" + flotte.getId(), jetonGestion, null).body();
        assertTrue(vehicules.contains("\"conducteurPrenom\":\"Thomas\""), vehicules);
        assertTrue(vehicules.contains("\"conducteurNom\":\"Leroy\""), vehicules);

        String detail = appeler("GET", "/api/vehicules/" + vehicule.getId(), jetonGestion, null).body();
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

    // ---------------------------------------------------------------- ⑤ modifier et supprimer une flotte

    @Test
    void gestionnaireModifieLeNomEtLaZoneDeSaFlotte() throws Exception {
        String route = "/flottes/" + flotte.getId();
        String jeton = creerJeton(gestionnaire);
        String nouveauNom = "Renommée " + UUID.randomUUID();

        HttpResponse<String> modifiee = appeler("PUT", route, jeton,
                "{\"nom\":\" " + nouveauNom + " \",\"centreLatitude\":49.4179,"
                        + "\"centreLongitude\":2.8261,\"rayonMetres\":3000}");
        assertEquals(200, modifiee.statusCode(), modifiee.body());
        assertTrue(modifiee.body().contains("\"nom\":\"" + nouveauNom + "\""), modifiee.body());
        assertTrue(modifiee.body().contains("\"rayonMetres\":3000.0"), modifiee.body());
        assertTrue(modifiee.body().contains("\"nombreVehicules\":1"), modifiee.body());

        HttpResponse<String> sansZone = appeler("PUT", route, jeton,
                "{\"nom\":\"" + nouveauNom + "\",\"centreLatitude\":null,"
                        + "\"centreLongitude\":null,\"rayonMetres\":null}");
        assertEquals(200, sansZone.statusCode());
        assertTrue(sansZone.body().contains("\"rayonMetres\":null"), sansZone.body());
        assertNull(flotteRepository.findById(flotte.getId()).orElseThrow().getRayonMetres());
    }

    @Test
    void modificationDeFlotteValideEtProtege() throws Exception {
        String route = "/flottes/" + flotte.getId();
        String jeton = creerJeton(gestionnaire);
        String zone = ",\"centreLatitude\":49.4,\"centreLongitude\":2.8,\"rayonMetres\":";

        HttpResponse<String> rayonNul = appeler("PUT", route, jeton, "{\"nom\":\"A\"" + zone + "0}");
        assertEquals(400, rayonNul.statusCode());
        assertErreur(rayonNul, "Le rayon de la zone doit être supérieur à 0 mètre");

        HttpResponse<String> incomplete = appeler("PUT", route, jeton,
                "{\"nom\":\"A\",\"centreLatitude\":49.4,\"rayonMetres\":500}");
        assertEquals(400, incomplete.statusCode());
        assertErreur(incomplete, "La zone doit avoir une latitude, une longitude et un rayon, ou aucun des trois");

        HttpResponse<String> latitude = appeler("PUT", route, jeton,
                "{\"nom\":\"A\",\"centreLatitude\":91,\"centreLongitude\":2.8,\"rayonMetres\":500}");
        assertEquals(400, latitude.statusCode());
        assertErreur(latitude, "La latitude du centre doit être comprise entre -90 et 90");

        HttpResponse<String> sansNom = appeler("PUT", route, jeton, "{\"nom\":\" \"}");
        assertEquals(400, sansNom.statusCode());
        assertErreur(sansNom, "Une flotte doit obligatoirement avoir un nom");

        Flotte autre = creerFlotte(gestionnaire, "Autre " + UUID.randomUUID());
        HttpResponse<String> doublon = appeler("PUT", route, jeton, "{\"nom\":\"" + autre.getNom() + "\"}");
        assertEquals(409, doublon.statusCode());
        assertErreur(doublon, "Une flotte avec ce nom existe déjà");

        String corps = "{\"nom\":\"Piratée\"}";
        assertEquals(401, appeler("PUT", route, null, corps).statusCode());
        for (Role role : Role.values()) {
            User intrus = creerCompte(role);
            HttpResponse<String> refus = appeler("PUT", route, creerJeton(intrus), corps);
            assertEquals(403, refus.statusCode(), role.name());
            assertErreur(refus, "Seul le gestionnaire de cette flotte peut la modifier ou la supprimer");
        }

        HttpResponse<String> introuvable = appeler("PUT", "/flottes/" + ID_INEXISTANT, jeton, corps);
        assertEquals(404, introuvable.statusCode());
        assertErreur(introuvable, "Flotte introuvable");

        assertEquals(flotte.getNom(), flotteRepository.findById(flotte.getId()).orElseThrow().getNom());
    }

    @Test
    void creationDeFlotteValideAussiLaZone() throws Exception {
        User nouveau = creerCompte(Role.GESTIONNAIRE);
        HttpResponse<String> reponse = appeler("POST", "/flottes?gestionnaireId=" + nouveau.getId(), creerJeton(nouveau),
                "{\"nom\":\"Zone vide\",\"centreLatitude\":49.4,\"centreLongitude\":2.8,\"rayonMetres\":-5}");
        assertEquals(400, reponse.statusCode());
        assertErreur(reponse, "Le rayon de la zone doit être supérieur à 0 mètre");
    }

    @Test
    void suppressionDeFlotteSupprimeVehiculesEtAlertesMaisPasLesConducteurs() throws Exception {
        Vehicule libre = creerVehicule(flotte, null);
        Long alerteId = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 5, 1, 8, 0), null).getId();
        String route = "/flottes/" + flotte.getId();

        assertEquals(401, appeler("DELETE", route, null, null).statusCode());
        assertEquals(403, appeler("DELETE", route, creerJeton(creerCompte(Role.GESTIONNAIRE)), null).statusCode());
        assertEquals(403, appeler("DELETE", route, creerJeton(creerCompte(Role.ADMINISTRATEUR)), null).statusCode());
        assertEquals(403, appeler("DELETE", route, creerJeton(conducteur), null).statusCode());
        assertEquals(404, appeler("DELETE", "/flottes/" + ID_INEXISTANT, creerJeton(gestionnaire), null)
                .statusCode());
        assertTrue(flotteRepository.existsById(flotte.getId()));

        HttpResponse<String> supprimee = appeler("DELETE", route, creerJeton(gestionnaire), null);
        assertEquals(204, supprimee.statusCode(), supprimee.body());

        assertFalse(flotteRepository.existsById(flotte.getId()));
        assertFalse(vehiculeRepository.existsById(vehicule.getId()));
        assertFalse(vehiculeRepository.existsById(libre.getId()));
        assertFalse(alerteRepository.existsById(alerteId));
        assertTrue(userRepository.existsById(conducteur.getId()));
        assertTrue(vehiculeRepository.findByConducteurId(conducteur.getId()).isEmpty());
        assertTrue(userRepository.existsById(gestionnaire.getId()));

        // Le conducteur peut être associé à un véhicule d'une autre flotte.
        Flotte nouvelle = creerFlotte(gestionnaire, "Nouvelle " + UUID.randomUUID());
        Vehicule suivant = creerVehicule(nouvelle, null);
        assertEquals(200, appeler("PUT", "/api/vehicules/" + suivant.getId() + "/conducteur", jetonGestion,
                "{\"conducteurId\":" + conducteur.getId() + "}").statusCode());
    }

    @Test
    void suppressionDunVehiculeAvecAlertes() throws Exception {
        Long alerteId = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 5, 2, 8, 0), null).getId();

        HttpResponse<String> reponse = appeler("DELETE", "/api/vehicules/" + vehicule.getId(), jetonGestion, null);
        assertEquals(204, reponse.statusCode(), reponse.body());

        assertFalse(vehiculeRepository.existsById(vehicule.getId()));
        assertFalse(alerteRepository.existsById(alerteId));
        assertTrue(userRepository.existsById(conducteur.getId()));
    }

    @Test
    void suppressionDeComptes() throws Exception {
        Long alerteId = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 5, 3, 8, 0), null).getId();

        // Conducteur : son véhicule reste dans la flotte, sans conducteur, avec ses alertes.
        HttpResponse<String> conducteurSupprime = appeler("DELETE", "/api/users/" + conducteur.getId(),
                creerJeton(conducteur), null);
        assertEquals(204, conducteurSupprime.statusCode(), conducteurSupprime.body());
        assertTrue(vehiculeRepository.existsById(vehicule.getId()));
        assertFalse(vehiculeRepository.findById(vehicule.getId()).orElseThrow().getActif());
        assertTrue(alerteRepository.existsById(alerteId));

        // Gestionnaire : ses flottes, leurs véhicules et leurs alertes.
        HttpResponse<String> gestionnaireSupprime = appeler("DELETE", "/api/users/" + gestionnaire.getId(),
                creerJeton(gestionnaire), null);
        assertEquals(204, gestionnaireSupprime.statusCode(), gestionnaireSupprime.body());
        assertFalse(flotteRepository.existsById(flotte.getId()));
        assertFalse(vehiculeRepository.existsById(vehicule.getId()));
        assertFalse(alerteRepository.existsById(alerteId));
    }

    // ---------------------------------------------------------------- ⑥ alertes par véhicule et vue admin

    @Test
    void alertesDunVehicule() throws Exception {
        Long ancienne = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 6, 1, 8, 0),
                LocalDateTime.of(2026, 6, 1, 8, 20)).getId();
        Long recente = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 6, 2, 8, 0), null).getId();
        Long autreVehicule = creerAlerte(creerVehicule(flotte, null), null,
                LocalDateTime.of(2026, 6, 3, 8, 0), null).getId();
        String route = "/api/vehicules/" + vehicule.getId() + "/alertes";

        HttpResponse<String> gestion = appeler("GET", route, creerJeton(gestionnaire), null);
        assertEquals(200, gestion.statusCode(), gestion.body());
        String corps = gestion.body();
        assertTrue(corps.indexOf("\"id\":" + recente + ",") < corps.indexOf("\"id\":" + ancienne + ","), corps);
        assertTrue(corps.indexOf("\"id\":" + ancienne + ",") > 0, corps);
        assertFalse(corps.contains("\"id\":" + autreVehicule + ","), corps);

        assertEquals(200, appeler("GET", route, creerJeton(creerCompte(Role.ADMINISTRATEUR)), null).statusCode());
        assertEquals(401, appeler("GET", route, null, null).statusCode());

        HttpResponse<String> autreGestionnaire = appeler("GET", route, creerJeton(creerCompte(Role.GESTIONNAIRE)), null);
        assertEquals(403, autreGestionnaire.statusCode());
        assertErreur(autreGestionnaire, "Accès aux alertes de ce véhicule interdit.");
        assertEquals(403, appeler("GET", route, creerJeton(conducteur), null).statusCode());

        HttpResponse<String> introuvable = appeler("GET", "/api/vehicules/" + ID_INEXISTANT + "/alertes",
                creerJeton(gestionnaire), null);
        assertEquals(404, introuvable.statusCode());
        assertErreur(introuvable, "Véhicule introuvable.");
    }

    @Test
    void toutesLesAlertesPourLAdministrateur() throws Exception {
        Long alerteId = creerAlerte(vehicule, conducteur, LocalDateTime.of(2026, 6, 4, 8, 0), null).getId();
        User autreGestionnaire = creerCompte(Role.GESTIONNAIRE);
        Flotte autreFlotte = creerFlotte(autreGestionnaire, "Autre flotte " + UUID.randomUUID());
        Long autreAlerte = creerAlerte(creerVehicule(autreFlotte, null), null,
                LocalDateTime.of(2026, 6, 5, 8, 0), null).getId();

        HttpResponse<String> admin = appeler("GET", "/api/alertes", creerJeton(creerCompte(Role.ADMINISTRATEUR)), null);
        assertEquals(200, admin.statusCode(), admin.body());
        assertTrue(admin.body().contains("\"id\":" + alerteId + ","), admin.body());
        assertTrue(admin.body().contains("\"id\":" + autreAlerte + ","), admin.body());
        assertTrue(admin.body().indexOf("\"id\":" + autreAlerte + ",") < admin.body().indexOf("\"id\":" + alerteId + ","));
        assertTrue(admin.body().contains("\"flotteNom\":\"" + autreFlotte.getNom() + "\""));

        assertEquals(401, appeler("GET", "/api/alertes", null, null).statusCode());
        HttpResponse<String> gestion = appeler("GET", "/api/alertes", creerJeton(gestionnaire), null);
        assertEquals(403, gestion.statusCode());
        assertErreur(gestion, "Action non autorisée pour votre rôle.");
        assertEquals(403, appeler("GET", "/api/alertes", creerJeton(conducteur), null).statusCode());

        User desactive = creerCompte(Role.ADMINISTRATEUR);
        String jeton = creerJeton(desactive);
        desactive.setActif(false);
        userRepository.save(desactive);
        HttpResponse<String> compteInactif = appeler("GET", "/api/alertes", jeton, null);
        assertEquals(403, compteInactif.statusCode());
        assertErreur(compteInactif, "Compte inaccessible.");
    }

    // ---------------------------------------------------------------- ⑦ comptes

    @Test
    void rechercheDunConducteurParEmail() throws Exception {
        String recherche = "/api/users/conducteurs?email=%20" + conducteur.getEmail().toUpperCase() + "%20";

        HttpResponse<String> gestion = appeler("GET", recherche, creerJeton(gestionnaire), null);
        assertEquals(200, gestion.statusCode(), gestion.body());
        assertTrue(gestion.body().contains("\"id\":" + conducteur.getId() + ","), gestion.body());
        assertTrue(gestion.body().contains("\"prenom\":\"Thomas\""), gestion.body());
        assertTrue(gestion.body().contains("\"vehiculeId\":" + vehicule.getId()), gestion.body());
        assertTrue(gestion.body().contains("\"immatriculation\":\"" + vehicule.getImmatriculation() + "\""));

        User libre = creerCompte(Role.CONDUCTEUR);
        HttpResponse<String> sansVehicule = appeler("GET", "/api/users/conducteurs?email=" + libre.getEmail(),
                creerJeton(creerCompte(Role.ADMINISTRATEUR)), null);
        assertEquals(200, sansVehicule.statusCode());
        assertTrue(sansVehicule.body().contains("\"vehiculeId\":null"), sansVehicule.body());

        assertEquals(401, appeler("GET", recherche, null, null).statusCode());
        HttpResponse<String> refus = appeler("GET", recherche, creerJeton(conducteur), null);
        assertEquals(403, refus.statusCode());
        assertErreur(refus, "Action non autorisée pour votre rôle.");

        HttpResponse<String> inconnu = appeler("GET", "/api/users/conducteurs?email=personne@example.test",
                creerJeton(gestionnaire), null);
        assertEquals(404, inconnu.statusCode());
        assertErreur(inconnu, "Aucun compte conducteur avec cette adresse e-mail.");

        HttpResponse<String> autreRole = appeler("GET", "/api/users/conducteurs?email=" + gestionnaire.getEmail(),
                creerJeton(gestionnaire), null);
        assertEquals(404, autreRole.statusCode());

        HttpResponse<String> vide = appeler("GET", "/api/users/conducteurs?email=", creerJeton(gestionnaire), null);
        assertEquals(400, vide.statusCode());
        assertErreur(vide, "L'adresse e-mail est obligatoire.");
    }

    @Test
    void administrateurActiveEtDesactiveLesComptes() throws Exception {
        User administrateur = creerCompte(Role.ADMINISTRATEUR);
        String jeton = creerJeton(administrateur);
        String route = "/api/users/" + conducteur.getId() + "/actif";

        HttpResponse<String> desactive = appeler("PATCH", route, jeton, "{\"actif\":false}");
        assertEquals(200, desactive.statusCode(), desactive.body());
        assertTrue(desactive.body().contains("\"actif\":false"), desactive.body());
        assertFalse(userRepository.findById(conducteur.getId()).orElseThrow().isActif());

        HttpResponse<String> connexion = appeler("POST", "/api/users/connexion", null,
                "{\"email\":\"" + conducteur.getEmail() + "\",\"motDePasse\":\"Fixture-test\"}");
        assertEquals(403, connexion.statusCode());
        assertErreur(connexion, "Ce compte est désactivé.");
        assertEquals(403, appeler("GET", "/api/conducteurs/" + conducteur.getId() + "/alertes",
                creerJeton(conducteur), null).statusCode());

        HttpResponse<String> reactive = appeler("PATCH", route, jeton, "{\"actif\":true}");
        assertEquals(200, reactive.statusCode());
        assertTrue(userRepository.findById(conducteur.getId()).orElseThrow().isActif());

        HttpResponse<String> sansValeur = appeler("PATCH", route, jeton, "{}");
        assertEquals(400, sansValeur.statusCode());
        assertErreur(sansValeur, "Le champ « actif » est obligatoire (true ou false).");

        HttpResponse<String> soiMeme = appeler("PATCH", "/api/users/" + administrateur.getId() + "/actif", jeton,
                "{\"actif\":false}");
        assertEquals(403, soiMeme.statusCode());
        assertErreur(soiMeme, "Vous ne pouvez pas modifier l'état de votre propre compte.");

        HttpResponse<String> introuvable = appeler("PATCH", "/api/users/" + ID_INEXISTANT + "/actif", jeton,
                "{\"actif\":false}");
        assertEquals(404, introuvable.statusCode());
        assertErreur(introuvable, "Utilisateur introuvable.");

        assertEquals(401, appeler("PATCH", route, null, "{\"actif\":false}").statusCode());
        assertEquals(403, appeler("PATCH", route, creerJeton(gestionnaire), "{\"actif\":false}").statusCode());
        assertEquals(403, appeler("PATCH", route, creerJeton(conducteur), "{\"actif\":false}").statusCode());
        assertTrue(userRepository.findById(conducteur.getId()).orElseThrow().isActif());
    }

    // ---------------------------------------------------------------- ⑧ sécurité des routes existantes

    /** Codes attendus, dans l'ordre : anonyme, conducteur, autre gestionnaire, administrateur, propriétaire. */
    private record Attendus(int anonyme, int conducteur, int autreGestionnaire, int administrateur, int proprietaire) {
    }

    private void verifierMatrice(String methode, String route, String corps, Attendus attendus,
            String jetonConducteur, String jetonAutre, String jetonAdmin) throws Exception {
        // Le propriétaire passe en dernier : sa requête peut modifier les données.
        String[] jetons = {null, jetonConducteur, jetonAutre, jetonAdmin, jetonGestion};
        int[] codes = {attendus.anonyme(), attendus.conducteur(), attendus.autreGestionnaire(),
                attendus.administrateur(), attendus.proprietaire()};
        String[] roles = {"anonyme", "conducteur", "autre gestionnaire", "administrateur", "propriétaire"};
        for (int i = 0; i < jetons.length; i++) {
            HttpResponse<String> reponse = appeler(methode, route, jetons[i], corps);
            assertEquals(codes[i], reponse.statusCode(),
                    methode + " " + route + " (" + roles[i] + ") : " + reponse.body());
        }
    }

    @Test
    void matriceDesAcces() throws Exception {
        String jetonConducteur = creerJeton(conducteur);
        String jetonAutre = creerJeton(creerCompte(Role.GESTIONNAIRE));
        String jetonAdmin = creerJeton(creerCompte(Role.ADMINISTRATEUR));
        Vehicule libre = creerVehicule(flotte, null);
        User nouveauConducteur = creerCompte(Role.CONDUCTEUR);
        String f = "/flottes/" + flotte.getId();
        String v = "/api/vehicules/" + vehicule.getId();
        String l = "/api/vehicules/" + libre.getId();
        String c = conducteur.getId().toString();

        Attendus lecture = new Attendus(401, 403, 403, 200, 200);
        Attendus modification = new Attendus(401, 403, 403, 403, 200);
        Attendus conducteurSeul = new Attendus(401, 200, 403, 403, 403);

        Object[][] matrice = {
            {"GET", "/flottes", null, new Attendus(401, 403, 200, 200, 200)},
            {"GET", "/flottes/gestionnaire/" + gestionnaire.getId(), null, lecture},
            {"GET", f, null, lecture},
            {"GET", "/api/vehicules/flotte/" + flotte.getId(), null, lecture},
            {"GET", v, null, lecture},
            {"GET", v + "/alertes", null, lecture},
            {"GET", "/api/flottes/" + flotte.getId() + "/positions", null, lecture},
            {"GET", "/api/flottes/" + flotte.getId() + "/alertes", null, lecture},
            {"GET", "/api/users", null, new Attendus(401, 403, 403, 200, 403)},
            {"GET", "/api/vehicules/conducteur/" + c, null, conducteurSeul},
            {"GET", "/api/conducteurs/" + c + "/alertes", null, conducteurSeul},
            {"GET", "/api/users/" + c, null, conducteurSeul},
            {"PUT", v, "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"CAMION\"}",
                    modification},
            {"POST", "/api/vehicules", "{\"immatriculation\":\"" + immatriculation()
                    + "\",\"type\":\"MOTO\",\"flotteId\":" + flotte.getId() + "}",
                    new Attendus(401, 403, 403, 403, 201)},
            {"PUT", l + "/conducteur", "{\"conducteurId\":" + nouveauConducteur.getId() + "}", modification},
            {"DELETE", l + "/conducteur", null, modification},
            {"DELETE", l, null, new Attendus(401, 403, 403, 403, 204)},
            {"PUT", f, "{\"nom\":\"" + flotte.getNom() + "\"}", modification},
            {"DELETE", f, null, new Attendus(401, 403, 403, 403, 204)},
        };

        for (Object[] ligne : matrice) {
            verifierMatrice((String) ligne[0], (String) ligne[1], (String) ligne[2], (Attendus) ligne[3],
                    jetonConducteur, jetonAutre, jetonAdmin);
        }
    }

    @Test
    void administrateurEnLectureSeuleSurLesVehicules() throws Exception {
        HttpResponse<String> refus = appeler("DELETE", "/api/vehicules/" + vehicule.getId() + "/conducteur",
                creerJeton(creerCompte(Role.ADMINISTRATEUR)), null);
        assertEquals(403, refus.statusCode());
        assertErreur(refus, "L'administrateur a un accès en lecture seule.");

        HttpResponse<String> autre = appeler("PUT", "/api/vehicules/" + vehicule.getId(),
                creerJeton(creerCompte(Role.GESTIONNAIRE)),
                "{\"immatriculation\":\"" + vehicule.getImmatriculation() + "\",\"type\":\"CAMION\"}");
        assertEquals(403, autre.statusCode());
        assertErreur(autre, "Seul le gestionnaire de cette flotte peut modifier ses véhicules.");

        HttpResponse<String> flotteInconnue = appeler("GET", "/api/vehicules/flotte/" + ID_INEXISTANT,
                jetonGestion, null);
        assertEquals(404, flotteInconnue.statusCode());
        assertErreur(flotteInconnue, "Flotte introuvable.");
    }

    @Test
    void suppressionDeCompteParLAdministrateurOuSoiMeme() throws Exception {
        User victime = creerCompte(Role.CONDUCTEUR);
        String route = "/api/users/" + victime.getId();
        String jetonAdmin = creerJeton(creerCompte(Role.ADMINISTRATEUR));

        assertEquals(401, appeler("DELETE", route, null, null).statusCode());
        HttpResponse<String> parConducteur = appeler("DELETE", route, creerJeton(conducteur), null);
        assertEquals(403, parConducteur.statusCode());
        assertErreur(parConducteur, "Suppression d'un autre compte interdite.");
        assertEquals(403, appeler("DELETE", route, jetonGestion, null).statusCode());
        assertTrue(userRepository.existsById(victime.getId()));

        assertEquals(204, appeler("DELETE", route, jetonAdmin, null).statusCode());
        assertFalse(userRepository.existsById(victime.getId()));

        HttpResponse<String> introuvable = appeler("DELETE", "/api/users/" + ID_INEXISTANT, jetonAdmin, null);
        assertEquals(404, introuvable.statusCode());
        assertErreur(introuvable, "Utilisateur introuvable.");

        User autoSuppression = creerCompte(Role.GESTIONNAIRE);
        assertEquals(204, appeler("DELETE", "/api/users/" + autoSuppression.getId(),
                creerJeton(autoSuppression), null).statusCode());
        assertFalse(userRepository.existsById(autoSuppression.getId()));

        // Gestionnaire supprimé par l'administrateur : ses flottes suivent, le conducteur reste.
        assertEquals(204, appeler("DELETE", "/api/users/" + gestionnaire.getId(), jetonAdmin, null).statusCode());
        assertFalse(flotteRepository.existsById(flotte.getId()));
        assertTrue(userRepository.existsById(conducteur.getId()));
    }

    @Test
    void parametresHistoriquesFacultatifsEtControles() throws Exception {
        User autre = creerCompte(Role.GESTIONNAIRE);
        Flotte flotteAutre = creerFlotte(autre, "Flotte de l'autre " + UUID.randomUUID());

        HttpResponse<String> detailSansParametre = appeler("GET", "/flottes/" + flotte.getId(), jetonGestion, null);
        assertEquals(200, detailSansParametre.statusCode());

        HttpResponse<String> mauvaisUtilisateur = appeler("GET",
                "/flottes/" + flotte.getId() + "?utilisateurId=" + autre.getId(), jetonGestion, null);
        assertEquals(403, mauvaisUtilisateur.statusCode());
        assertErreur(mauvaisUtilisateur, "Le paramètre « utilisateurId » doit désigner le compte connecté.");

        HttpResponse<String> mauvaisGestionnaire = appeler("POST", "/flottes?gestionnaireId=" + autre.getId(),
                jetonGestion, "{\"nom\":\"Usurpée\"}");
        assertEquals(403, mauvaisGestionnaire.statusCode());
        assertErreur(mauvaisGestionnaire, "Le paramètre « gestionnaireId » doit désigner le compte connecté.");

        User nouveau = creerCompte(Role.GESTIONNAIRE);
        HttpResponse<String> creee = appeler("POST", "/flottes", creerJeton(nouveau), "{\"nom\":\"Sans paramètre\"}");
        assertEquals(200, creee.statusCode(), creee.body());
        assertTrue(creee.body().contains("\"gestionnaireId\":" + nouveau.getId()), creee.body());

        HttpResponse<String> parAdmin = appeler("POST", "/flottes", creerJeton(creerCompte(Role.ADMINISTRATEUR)),
                "{\"nom\":\"Admin\"}");
        assertEquals(403, parAdmin.statusCode());

        // GET /flottes : ses flottes pour un gestionnaire, toutes pour l'administrateur.
        String siennes = appeler("GET", "/flottes", jetonGestion, null).body();
        assertTrue(siennes.contains(flotte.getNom()), siennes);
        assertFalse(siennes.contains(flotteAutre.getNom()), siennes);
        String toutes = appeler("GET", "/flottes", creerJeton(creerCompte(Role.ADMINISTRATEUR)), null).body();
        assertTrue(toutes.contains(flotte.getNom()) && toutes.contains(flotteAutre.getNom()));

        HttpResponse<String> flottesDunAutre = appeler("GET", "/flottes/gestionnaire/" + autre.getId(),
                jetonGestion, null);
        assertEquals(403, flottesDunAutre.statusCode());
    }

    @Test
    void routesPubliquesRestentAccessibles() throws Exception {
        assertEquals(200, appeler("POST", "/api/users/deconnexion", null, null).statusCode() / 100 * 100);
        assertEquals(401, appeler("POST", "/api/users/connexion", null,
                "{\"email\":\"inconnu@example.test\",\"motDePasse\":\"x\"}").statusCode());
        assertEquals(200, appeler("GET", "/v3/api-docs", null, null).statusCode());
    }

    @Test
    void simulateurListeSesVehiculesAvecSaCle() throws Exception {
        Vehicule libre = creerVehicule(flotte, null);

        assertEquals(401, appeler("GET", "/api/simulateur/vehicules", null, null).statusCode());

        HttpResponse<String> liste = appelerSimulateur("GET", "/api/simulateur/vehicules", null);
        assertEquals(200, liste.statusCode(), liste.body());
        assertTrue(liste.body().contains("{\"vehiculeId\":" + vehicule.getId() + ",\"flotteId\":" + flotte.getId()
                + ",\"centreLatitude\":48.1,\"centreLongitude\":2.1,\"rayonMetres\":1000.0}"), liste.body());
        assertFalse(liste.body().contains("\"vehiculeId\":" + libre.getId() + ","), liste.body());
    }

    @Test
    void desactiverUnConducteurSuspendSonVehiculeSansLeDissocier() throws Exception {
        String jetonAdmin = creerJeton(creerCompte(Role.ADMINISTRATEUR));
        String route = "/api/users/" + conducteur.getId() + "/actif";

        assertEquals(200, appeler("PATCH", route, jetonAdmin, "{\"actif\":false}").statusCode());
        Vehicule suspendu = vehiculeRepository.findById(vehicule.getId()).orElseThrow();
        assertFalse(suspendu.getActif());
        assertEquals(vehicule.getId(), vehiculeRepository.findByConducteurId(conducteur.getId()).orElseThrow().getId());
        assertFalse(appelerSimulateur("GET", "/api/simulateur/vehicules", null).body()
                .contains("\"vehiculeId\":" + vehicule.getId() + ","));
        IllegalArgumentException refus = assertThrows(IllegalArgumentException.class,
                () -> positionService.preparerPositionSimulee(new PositionGpsRequest(vehicule.getId(), 48.1, 2.1)));
        assertEquals("Ce véhicule n'est pas actif.", refus.getMessage());

        assertEquals(200, appeler("PATCH", route, jetonAdmin, "{\"actif\":true}").statusCode());
        assertTrue(vehiculeRepository.findById(vehicule.getId()).orElseThrow().getActif());
        assertTrue(appelerSimulateur("GET", "/api/simulateur/vehicules", null).body()
                .contains("\"vehiculeId\":" + vehicule.getId() + ","));

        // Un gestionnaire désactivé : ses véhicules ne changent pas.
        assertEquals(200, appeler("PATCH", "/api/users/" + gestionnaire.getId() + "/actif", jetonAdmin,
                "{\"actif\":false}").statusCode());
        assertTrue(vehiculeRepository.findById(vehicule.getId()).orElseThrow().getActif());
        assertEquals(403, appeler("GET", "/flottes", jetonGestion, null).statusCode());
    }

    // ---------------------------------------------------------------- outils

    private HttpResponse<String> appelerSimulateur(String methode, String chemin, String json) throws Exception {
        HttpRequest.Builder requete = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + chemin))
                .timeout(Duration.ofSeconds(10))
                .header("X-Simulateur-Key", "cle-simulateur-test")
                .method(methode, json == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json));
        if (json != null) {
            requete.header("Content-Type", "application/json");
        }
        return httpClient.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    }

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

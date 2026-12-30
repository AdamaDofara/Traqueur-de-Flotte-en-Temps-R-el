package traqueur_flotte;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import traqueur_flotte.DTO.UserResponseDTO;
import traqueur_flotte.model.Role;
import traqueur_flotte.model.User;
import traqueur_flotte.repository.UserRepository;
import traqueur_flotte.security.JwtService;

/**
 * Modification de son profil (PUT /api/users/{id}) et de son mot de passe
 * (PUT /api/users/{id}/mot-de-passe) : codes HTTP, messages et champ en cause.
 * Mêmes propriétés et même profil que GestionIntegrationTest, pour partager le contexte Spring.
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
class ProfilIntegrationTest {

    private static final String MOT_DE_PASSE = "Secret-123";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @MockitoBean(name = "brokerMessagingTemplate", enforceOverride = true)
    private SimpMessagingTemplate messagerie;

    @LocalServerPort
    private int port;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    private User conducteur;
    private String jeton;

    @BeforeEach
    void preparerCompte() {
        conducteur = creerCompte(Role.CONDUCTEUR);
        jeton = creerJeton(conducteur);
    }

    // ---- PUT /api/users/{id} ----

    @Test
    void modifierSonProfilNeChangeNiLeRoleNiLEtat() throws Exception {
        String email = "Nouvel." + UUID.randomUUID() + "@Example.test";
        String telephone = telephoneAleatoire();
        String corps = """
                {"prenom":"  Inès ","nom":"Durand","email":"%s","telephone":"%s",
                 "role":"ADMINISTRATEUR","actif":false}""".formatted(email, telephone);

        HttpResponse<String> reponse = appeler("PUT", profil(conducteur), jeton, corps);

        assertEquals(200, reponse.statusCode(), reponse.body());
        JsonNode profil = JSON.readTree(reponse.body());
        assertEquals("Inès", profil.get("prenom").asString());
        assertEquals("Durand", profil.get("nom").asString());
        assertEquals(email.toLowerCase(), profil.get("email").asString());
        assertEquals(telephone, profil.get("telephone").asString());
        assertEquals("CONDUCTEUR", profil.get("role").asString());
        assertTrue(profil.get("actif").asBoolean());

        User enBase = userRepository.findById(conducteur.getId()).orElseThrow();
        assertEquals(Role.CONDUCTEUR, enBase.getRole());
        assertTrue(enBase.isActif());
        assertEquals(email.toLowerCase(), enBase.getEmail());
    }

    @Test
    void telephoneVideEfface_telephoneAbsentConserve() throws Exception {
        conducteur.setTelephone(telephoneAleatoire());
        userRepository.save(conducteur);

        HttpResponse<String> sansTelephone = appeler("PUT", profil(conducteur), jeton,
                corpsProfil("Thomas", "Leroy", conducteur.getEmail(), null));
        assertEquals(200, sansTelephone.statusCode(), sansTelephone.body());
        assertEquals(conducteur.getTelephone(), JSON.readTree(sansTelephone.body()).get("telephone").asString());

        HttpResponse<String> telephoneVide = appeler("PUT", profil(conducteur), jeton,
                corpsProfil("Thomas", "Leroy", conducteur.getEmail(), ""));
        assertEquals(200, telephoneVide.statusCode(), telephoneVide.body());
        assertTrue(JSON.readTree(telephoneVide.body()).get("telephone").isNull());
        assertNull(userRepository.findById(conducteur.getId()).orElseThrow().getTelephone());
    }

    @Test
    void profilInvalideIndiqueLeChamp() throws Exception {
        assertErreur(appeler("PUT", profil(conducteur), jeton, corpsProfil("Thomas", "  ", conducteur.getEmail(), null)),
                400, "Le nom est obligatoire.", "nom");
        assertErreur(appeler("PUT", profil(conducteur), jeton, corpsProfil("", "Leroy", conducteur.getEmail(), null)),
                400, "Le prénom est obligatoire.", "prenom");
        assertErreur(appeler("PUT", profil(conducteur), jeton, corpsProfil("Thomas", "Leroy", "pas-un-email", null)),
                400, "L'adresse email est invalide.", "email");
    }

    @Test
    void emailOuTelephoneDejaUtilises() throws Exception {
        User autre = creerCompte(Role.GESTIONNAIRE);
        autre.setTelephone(telephoneAleatoire());
        userRepository.save(autre);

        assertErreur(appeler("PUT", profil(conducteur), jeton,
                        corpsProfil("Thomas", "Leroy", autre.getEmail().toUpperCase(), null)),
                409, "Cette adresse email est déjà utilisée.", "email");
        assertErreur(appeler("PUT", profil(conducteur), jeton,
                        corpsProfil("Thomas", "Leroy", conducteur.getEmail(), autre.getTelephone())),
                409, "Ce numéro de téléphone est déjà utilisé.", "telephone");
    }

    @Test
    void profilAccesReserveAuCompteLuiMeme() throws Exception {
        User autre = creerCompte(Role.CONDUCTEUR);
        String corps = corpsProfil("Pirate", "Pirate", autre.getEmail(), null);

        assertEquals(401, appeler("PUT", profil(autre), null, corps).statusCode());
        assertErreur(appeler("PUT", profil(autre), jeton, corps), 403, "Accès interdit à ce profil.", null);

        User inchange = userRepository.findById(autre.getId()).orElseThrow();
        assertEquals("Leroy", inchange.getNom());
    }

    // ---- PUT /api/users/{id}/mot-de-passe ----

    @Test
    void changerSonMotDePasse() throws Exception {
        HttpResponse<String> reponse = appeler("PUT", motDePasse(conducteur), jeton,
                corpsMotDePasse("motDePasseActuel", MOT_DE_PASSE, "Nouveau-456"));

        assertEquals(200, reponse.statusCode(), reponse.body());
        assertEquals("Le mot de passe a été modifié.", JSON.readTree(reponse.body()).get("message").asString());
        assertEquals(200, connexion(conducteur.getEmail(), "Nouveau-456").statusCode());
        assertEquals(401, connexion(conducteur.getEmail(), MOT_DE_PASSE).statusCode());
    }

    @Test
    void ancienNomDeChampToujoursAccepte() throws Exception {
        HttpResponse<String> reponse = appeler("PUT", motDePasse(conducteur), jeton,
                corpsMotDePasse("ancienMotDePasse", MOT_DE_PASSE, "Nouveau-789"));

        assertEquals(200, reponse.statusCode(), reponse.body());
        assertEquals(200, connexion(conducteur.getEmail(), "Nouveau-789").statusCode());
    }

    @Test
    void motDePasseInvalideIndiqueLeChamp() throws Exception {
        assertErreur(appeler("PUT", motDePasse(conducteur), jeton,
                        corpsMotDePasse("motDePasseActuel", "Mauvais-123", "Nouveau-456")),
                400, "Le mot de passe actuel est incorrect.", "motDePasseActuel");
        assertErreur(appeler("PUT", motDePasse(conducteur), jeton,
                        corpsMotDePasse("motDePasseActuel", null, "Nouveau-456")),
                400, "Le mot de passe actuel est incorrect.", "motDePasseActuel");
        assertErreur(appeler("PUT", motDePasse(conducteur), jeton,
                        corpsMotDePasse("motDePasseActuel", MOT_DE_PASSE, "court")),
                400, "Le mot de passe doit contenir au moins 8 caractères.", "nouveauMotDePasse");
        assertErreur(appeler("PUT", motDePasse(conducteur), jeton,
                        corpsMotDePasse("motDePasseActuel", MOT_DE_PASSE, MOT_DE_PASSE)),
                400, "Le nouveau mot de passe doit être différent de l'ancien.", "nouveauMotDePasse");

        assertEquals(200, connexion(conducteur.getEmail(), MOT_DE_PASSE).statusCode());
    }

    @Test
    void motDePasseAccesReserveAuCompteLuiMeme() throws Exception {
        User autre = creerCompte(Role.CONDUCTEUR);
        String corps = corpsMotDePasse("motDePasseActuel", MOT_DE_PASSE, "Nouveau-456");

        assertEquals(401, appeler("PUT", motDePasse(autre), null, corps).statusCode());
        assertErreur(appeler("PUT", motDePasse(autre), jeton, corps), 403, "Accès interdit à ce profil.", null);
        assertEquals(200, connexion(autre.getEmail(), MOT_DE_PASSE).statusCode());
    }

    // ---- Outils ----

    private static String profil(User utilisateur) {
        return "/api/users/" + utilisateur.getId();
    }

    private static String motDePasse(User utilisateur) {
        return "/api/users/" + utilisateur.getId() + "/mot-de-passe";
    }

    private static String corpsProfil(String prenom, String nom, String email, String telephone) {
        return "{\"prenom\":" + texte(prenom) + ",\"nom\":" + texte(nom) + ",\"email\":" + texte(email)
                + (telephone == null ? "" : ",\"telephone\":" + texte(telephone)) + "}";
    }

    private static String corpsMotDePasse(String champActuel, String actuel, String nouveau) {
        return "{\"" + champActuel + "\":" + texte(actuel) + ",\"nouveauMotDePasse\":" + texte(nouveau) + "}";
    }

    private static String texte(String valeur) {
        return valeur == null ? "null" : "\"" + valeur.replace("\"", "\\\"") + "\"";
    }

    private static String telephoneAleatoire() {
        return "+336" + ThreadLocalRandom.current().nextInt(10_000_000, 99_999_999);
    }

    private static void assertErreur(HttpResponse<String> reponse, int statut, String message, String champ) {
        assertEquals(statut, reponse.statusCode(), reponse.body());
        JsonNode corps = JSON.readTree(reponse.body());
        assertEquals(message, corps.get("erreur").asString());
        if (champ == null) {
            assertFalse(corps.has("champ"), "Pas de champ attendu : " + reponse.body());
        } else {
            assertEquals(champ, corps.get("champ").asString());
        }
    }

    private HttpResponse<String> connexion(String email, String motDePasse) throws Exception {
        return appeler("POST", "/api/users/connexion", null,
                "{\"email\":" + texte(email) + ",\"motDePasse\":" + texte(motDePasse) + "}");
    }

    private HttpResponse<String> appeler(String methode, String chemin, String jetonAcces, String json)
            throws Exception {
        HttpRequest.Builder requete = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + chemin))
                .timeout(Duration.ofSeconds(10))
                .method(methode, json == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json));
        if (json != null) {
            requete.header("Content-Type", "application/json");
        }
        if (jetonAcces != null) {
            requete.header("Authorization", "Bearer " + jetonAcces);
        }
        return httpClient.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    }

    private User creerCompte(Role role) {
        User utilisateur = new User();
        utilisateur.setNom("Leroy");
        utilisateur.setPrenom("Thomas");
        utilisateur.setEmail(UUID.randomUUID() + "@example.test");
        utilisateur.setMotDePasse(passwordEncoder.encode(MOT_DE_PASSE));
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

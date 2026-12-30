import java.io.IOException;
import java.io.Reader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Simulateur de boîtiers GPS. Usage : java SimulateurApp.java [urlBackend]
 * Récupère les véhicules actifs via l'API REST, les fait avancer toutes les 3 s
 * et poste leurs positions en HTTP sur /api/simulateur/positions.
 */
public class SimulateurApp {

    static final String BASE_URL_DEFAUT = "http://127.0.0.1:8080";
    static final String ROUTE_POSITIONS = "/api/simulateur/positions";
    static final String ROUTE_VEHICULES = "/api/simulateur/vehicules";
    static final int REFRESH_SECONDES = 30;
    static final int TICK_SECONDES = 3;
    static final double METRES_PAR_DEGRE = 111_320.0;
    // Un véhicule sur DEMO_MODULO sort de sa zone pour déclencher les alertes.
    static final int DEMO_MODULO = 3;

    static final Random RANDOM = new Random();

    record Zone(double lat, double lon, double rayon) {}

    enum Phase { DANS_ZONE, SORTIE, DEHORS, RETOUR }

    static class VehiculeSim {
        final long id;
        final Zone zone;
        final boolean demo;
        double lat;
        double lon;
        double cap = RANDOM.nextDouble() * 2 * Math.PI;
        Phase phase = Phase.DANS_ZONE;
        int ticksPhase = 0;
        int dureeDansZone = 15 + RANDOM.nextInt(15);
        int dureeDehors = 5 + RANDOM.nextInt(5);
        double vitesse; // m/s, vitesse du dernier tick (envoyée en km/h)

        VehiculeSim(long id, Zone zone, boolean demo) {
            this.id = id;
            this.zone = zone;
            this.demo = demo;
            double r = zone.rayon() * 0.5 * Math.sqrt(RANDOM.nextDouble());
            double a = RANDOM.nextDouble() * 2 * Math.PI;
            this.lat = zone.lat() + r * Math.cos(a) / METRES_PAR_DEGRE;
            this.lon = zone.lon() + r * Math.sin(a) / (METRES_PAR_DEGRE * Math.cos(Math.toRadians(zone.lat())));
        }

        double dx() { return (lon - zone.lon()) * METRES_PAR_DEGRE * Math.cos(Math.toRadians(lat)); }
        double dy() { return (lat - zone.lat()) * METRES_PAR_DEGRE; }
        double distanceCentre() { return Math.hypot(dx(), dy()); }
        // Cap (0 = nord, sens horaire) pointant vers le centre de la zone.
        double capVersCentre() { return normaliser(Math.atan2(-dx(), -dy())); }
        double capDepuisCentre() { return normaliser(capVersCentre() + Math.PI); }

        void avancer() {
            double dist = distanceCentre();
            vitesse = 8 + RANDOM.nextDouble() * 6; // ~30 à 50 km/h
            double virageMax = Math.toRadians(25);
            double cibleCap = cap;

            switch (phase) {
                case DANS_ZONE -> {
                    cibleCap = cap + Math.toRadians(RANDOM.nextGaussian() * 12);
                    if (dist > zone.rayon() * 0.8) cibleCap = capVersCentre();
                    if (demo && ++ticksPhase >= dureeDansZone) changerPhase(Phase.SORTIE);
                }
                case SORTIE -> {
                    vitesse = 18 + RANDOM.nextDouble() * 4;
                    cibleCap = capDepuisCentre() + Math.toRadians(RANDOM.nextGaussian() * 6);
                    if (dist > zone.rayon() * 1.3) changerPhase(Phase.DEHORS);
                }
                case DEHORS -> {
                    cibleCap = cap + Math.toRadians(RANDOM.nextGaussian() * 12);
                    if (++ticksPhase >= dureeDehors) changerPhase(Phase.RETOUR);
                }
                case RETOUR -> {
                    vitesse = 18 + RANDOM.nextDouble() * 4;
                    cibleCap = capVersCentre();
                    if (dist < zone.rayon() * 0.5) {
                        dureeDansZone = 15 + RANDOM.nextInt(15);
                        dureeDehors = 5 + RANDOM.nextInt(5);
                        changerPhase(Phase.DANS_ZONE);
                    }
                }
            }

            // Virage limité par tick : pas de changement de direction brutal.
            double ecart = normaliserSigne(cibleCap - cap);
            cap = normaliser(cap + Math.max(-virageMax, Math.min(virageMax, ecart)));

            double d = vitesse * TICK_SECONDES;
            lat += d * Math.cos(cap) / METRES_PAR_DEGRE;
            lon += d * Math.sin(cap) / (METRES_PAR_DEGRE * Math.cos(Math.toRadians(lat)));
        }

        void changerPhase(Phase p) {
            phase = p;
            ticksPhase = 0;
        }

        static double normaliser(double a) {
            double r = a % (2 * Math.PI);
            return r < 0 ? r + 2 * Math.PI : r;
        }

        static double normaliserSigne(double a) {
            double r = normaliser(a);
            return r > Math.PI ? r - 2 * Math.PI : r;
        }
    }

    final String baseUrl;
    final String cleApi;
    final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    // Accédé uniquement depuis le thread unique du scheduler.
    final Map<Long, VehiculeSim> vehicules = new HashMap<>();

    SimulateurApp(String baseUrl, String cleApi) {
        this.cleApi = cleApi;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }

    /** Même fichier que le back (spring.config.import), relatif au dossier de lancement. */
    static final Path FICHIER_SECRETS = Path.of(".env.properties");

    /**
     * Clé partagée avec le back : la variable d'environnement SIMULATEUR_API_KEY est prioritaire,
     * sinon la valeur de .env.properties s'il existe. Renvoie null si aucune n'est renseignée.
     */
    static String lireCleApi() {
        String cle = System.getenv("SIMULATEUR_API_KEY");
        if (cle != null && !cle.isBlank()) {
            return cle.trim();
        }
        if (!Files.isRegularFile(FICHIER_SECRETS)) {
            return null;
        }
        Properties secrets = new Properties();
        try (Reader lecteur = Files.newBufferedReader(FICHIER_SECRETS, StandardCharsets.UTF_8)) {
            secrets.load(lecteur);
        } catch (IOException e) {
            System.err.println("Lecture de " + FICHIER_SECRETS + " impossible : " + e.getMessage());
            return null;
        }
        cle = secrets.getProperty("SIMULATEUR_API_KEY");
        return cle == null || cle.isBlank() ? null : cle.trim();
    }

    public static void main(String[] args) {
        String url = args.length > 0 ? args[0] : BASE_URL_DEFAUT;
        String cleApi = lireCleApi();
        if (cleApi == null) {
            System.err.println("SIMULATEUR_API_KEY introuvable : renseigne-la dans " + FICHIER_SECRETS
                    + " (lancement depuis la racine du projet) ou en variable d'environnement.");
            return;
        }
        SimulateurApp app = new SimulateurApp(url, cleApi);
        System.out.println("Simulateur GPS démarré, backend : " + url);

        ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleWithFixedDelay(() -> protege("rafraîchissement", app::rafraichir),
                0, REFRESH_SECONDES, TimeUnit.SECONDS);
        scheduler.scheduleAtFixedRate(() -> protege("tick", app::tick),
                TICK_SECONDES, TICK_SECONDES, TimeUnit.SECONDS);
    }

    interface Tache { void run() throws Exception; }

    // Une exception non gérée annulerait définitivement la tâche planifiée.
    static void protege(String nom, Tache t) {
        try {
            t.run();
        } catch (Exception e) {
            System.err.println("Erreur (" + nom + ") : " + e);
        }
    }

    void rafraichir() throws Exception {
        Set<Long> actifs = new HashSet<>();
        int index = 0;
        // Le back ne renvoie que les véhicules actifs, avec un conducteur, dans une flotte qui a une zone.
        for (Object v : listeJson(get(ROUTE_VEHICULES))) {
            Map<?, ?> vehicule = (Map<?, ?>) v;
            Object lat = vehicule.get("centreLatitude");
            Object lon = vehicule.get("centreLongitude");
            Object rayon = vehicule.get("rayonMetres");
            if (!(lat instanceof Double) || !(lon instanceof Double) || !(rayon instanceof Double)) {
                System.err.println("Véhicule " + vehicule.get("vehiculeId") + " sans zone, ignoré.");
                continue;
            }
            Zone zone = new Zone((Double) lat, (Double) lon, (Double) rayon);
            if (!Double.isFinite(zone.lat()) || Math.abs(zone.lat()) >= 90
                    || !Double.isFinite(zone.lon()) || Math.abs(zone.lon()) > 180
                    || !Double.isFinite(zone.rayon()) || zone.rayon() <= 0) {
                System.err.println("Zone invalide pour la flotte " + vehicule.get("flotteId"));
                continue;
            }

            long id = ((Double) vehicule.get("vehiculeId")).longValue();
            actifs.add(id);
            boolean demo = index++ % DEMO_MODULO == 0;
            vehicules.computeIfAbsent(id, k -> {
                System.out.println("Véhicule " + k + " simulé" + (demo ? " (démo hors zone)" : ""));
                return new VehiculeSim(k, zone, demo);
            });
        }
        vehicules.keySet().removeIf(id -> {
            boolean retire = !actifs.contains(id);
            if (retire) System.out.println("Véhicule " + id + " retiré (inactif ou supprimé)");
            return retire;
        });
    }

    void tick() throws Exception {
        if (vehicules.isEmpty()) return;
        String timestamp = Instant.now().truncatedTo(ChronoUnit.SECONDS).toString();
        StringBuilder json = new StringBuilder("[");
        for (VehiculeSim v : vehicules.values()) {
            v.avancer();
            if (json.length() > 1) json.append(',');
            json.append(String.format(Locale.ROOT,
                    "{\"vehiculeId\":%d,\"latitude\":%.6f,\"longitude\":%.6f,\"vitesseKmh\":%.1f,\"timestamp\":\"%s\"}",
                    v.id, v.lat, v.lon, v.vitesse * 3.6, timestamp));
        }
        json.append(']');
        System.out.println("POST " + ROUTE_POSITIONS + " -> " + json);
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl + ROUTE_POSITIONS))
                .timeout(Duration.ofSeconds(5))
                .header("Content-Type", "application/json")
                .header("X-Simulateur-Key", cleApi)
                .POST(HttpRequest.BodyPublishers.ofString(json.toString()))
                .build();
        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() / 100 != 2) {
            System.err.println("POST " + ROUTE_POSITIONS + " -> HTTP "
                    + resp.statusCode() + " " + resp.body());
            return;
        }

        // HTTP 200 signifie que le lot a été lu. Chaque point a son propre statut.
        for (Object element : listeJson(resp.body())) {
            Map<?, ?> resultat = (Map<?, ?>) element;
            if (!Boolean.TRUE.equals(resultat.get("accepte"))) {
                System.err.println("Position rejetée pour le véhicule "
                        + resultat.get("vehiculeId") + " : " + resultat.get("erreur"));
            }
        }
    }

    String get(String chemin) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl + chemin))
                .timeout(Duration.ofSeconds(5))
                .header("Accept", "application/json")
                .header("X-Simulateur-Key", cleApi)
                .GET().build();
        HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() / 100 != 2) {
            throw new IllegalStateException("GET " + chemin + " -> HTTP " + resp.statusCode());
        }
        return resp.body();
    }

    static List<?> listeJson(String json) {
        Object o = new Json(json).lire();
        if (!(o instanceof List<?> l)) throw new IllegalStateException("Tableau JSON attendu");
        return l;
    }

    /** Parseur JSON minimal : Map, List, String, Double, Boolean, null. */
    static class Json {
        final String s;
        int i = 0;

        Json(String s) { this.s = s; }

        Object lire() { return valeur(); }

        void blancs() {
            while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++;
        }

        Object valeur() {
            blancs();
            char c = s.charAt(i);
            if (c == '{') return objet();
            if (c == '[') return tableau();
            if (c == '"') return chaine();
            if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (s.startsWith("null", i)) { i += 4; return null; }
            int debut = i;
            while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
            if (debut == i) throw new IllegalStateException("JSON invalide à la position " + i);
            return Double.parseDouble(s.substring(debut, i));
        }

        Map<String, Object> objet() {
            Map<String, Object> m = new HashMap<>();
            i++;
            blancs();
            if (s.charAt(i) == '}') { i++; return m; }
            while (true) {
                blancs();
                String cle = chaine();
                blancs();
                i++; // ':'
                m.put(cle, valeur());
                blancs();
                if (s.charAt(i++) == '}') return m;
            }
        }

        List<Object> tableau() {
            List<Object> l = new ArrayList<>();
            i++;
            blancs();
            if (s.charAt(i) == ']') { i++; return l; }
            while (true) {
                l.add(valeur());
                blancs();
                if (s.charAt(i++) == ']') return l;
            }
        }

        String chaine() {
            StringBuilder sb = new StringBuilder();
            i++; // guillemet ouvrant
            while (s.charAt(i) != '"') {
                char c = s.charAt(i++);
                if (c == '\\') {
                    char e = s.charAt(i++);
                    switch (e) {
                        case 'n' -> sb.append('\n');
                        case 't' -> sb.append('\t');
                        case 'r' -> sb.append('\r');
                        case 'b' -> sb.append('\b');
                        case 'f' -> sb.append('\f');
                        case 'u' -> { sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
                        default -> sb.append(e);
                    }
                } else {
                    sb.append(c);
                }
            }
            i++;
            return sb.toString();
        }
    }
}

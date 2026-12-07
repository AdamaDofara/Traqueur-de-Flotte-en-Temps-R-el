package traqueur_flotte.services;

/** Calculs géographiques partagés (zone autorisée, vitesse). */
public final class Geo {

    private static final double RAYON_TERRE_METRES = 6_371_000;

    private Geo() {
    }

    /** Distance à vol d'oiseau (formule de Haversine), en mètres. */
    public static double distanceMetres(double lat1, double lon1, double lat2, double lon2) {
        double deltaLatitude = Math.toRadians(lat2 - lat1);
        double deltaLongitude = Math.toRadians(lon2 - lon1);

        double sinusLatitude = Math.sin(deltaLatitude / 2);
        double sinusLongitude = Math.sin(deltaLongitude / 2);

        double a = sinusLatitude * sinusLatitude
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * sinusLongitude * sinusLongitude;

        return 2 * RAYON_TERRE_METRES * Math.asin(Math.sqrt(Math.min(1.0, a)));
    }
}

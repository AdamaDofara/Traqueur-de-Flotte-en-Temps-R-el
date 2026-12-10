package traqueur_flotte.DTO;

/**
 * Position diffusée sur /topic/flottes/{id}/positions et /topic/conducteur/{id}/positions,
 * et renvoyée par GET /api/flottes/{id}/positions. vitesseKmh vaut null si elle est inconnue.
 */
public record PositionGpsMessage(
        Long vehiculeId,
        Long flotteId,
        double latitude,
        double longitude,
        String recueA,
        Double vitesseKmh
) {
    public PositionGpsMessage(
            Long vehiculeId, Long flotteId, double latitude, double longitude, String recueA
    ) {
        this(vehiculeId, flotteId, latitude, longitude, recueA, null);
    }
}

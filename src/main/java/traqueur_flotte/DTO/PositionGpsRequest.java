package traqueur_flotte.DTO;

/**
 * Position envoyée par un conducteur (STOMP /app/positions) ou par le simulateur.
 * vitesseKmh est facultative : sans elle, le back la calcule depuis la position précédente.
 */
public record PositionGpsRequest(
        Long vehiculeId,
        Double latitude,
        Double longitude,
        Double vitesseKmh
) {
    public PositionGpsRequest(Long vehiculeId, Double latitude, Double longitude) {
        this(vehiculeId, latitude, longitude, null);
    }
}

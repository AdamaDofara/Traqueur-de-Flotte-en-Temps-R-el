package traqueur_flotte.DTO;

/**
 * Véhicule à animer par le simulateur (GET /api/simulateur/vehicules) :
 * actif, avec un conducteur, et la zone de sa flotte.
 */
public record VehiculeSimuleDTO(
        Long vehiculeId,
        Long flotteId,
        Double centreLatitude,
        Double centreLongitude,
        Double rayonMetres
) {
}

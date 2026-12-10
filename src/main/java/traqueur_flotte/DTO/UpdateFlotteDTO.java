package traqueur_flotte.DTO;

/**
 * Corps de PUT /flottes/{id}. Remplace le nom et la zone de la flotte.
 * La zone est facultative : les trois champs renseignés, ou les trois à null pour la supprimer.
 */
public record UpdateFlotteDTO(
        String nom,
        Double centreLatitude,
        Double centreLongitude,
        Double rayonMetres
) {
}

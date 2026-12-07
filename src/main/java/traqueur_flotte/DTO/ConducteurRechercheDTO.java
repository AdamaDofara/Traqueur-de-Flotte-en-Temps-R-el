package traqueur_flotte.DTO;

/**
 * Compte conducteur trouvé par e-mail (GET /api/users/conducteurs?email=), pour l'associer à un véhicule.
 * vehiculeId et immatriculation valent null si le conducteur n'a pas encore de véhicule.
 */
public record ConducteurRechercheDTO(
        Long id,
        String prenom,
        String nom,
        String email,
        String telephone,
        boolean actif,
        Long vehiculeId,
        String immatriculation
) {
}

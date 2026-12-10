package traqueur_flotte.DTO;

/** Corps de PATCH /api/users/{id}/actif : true pour activer le compte, false pour le désactiver. */
public record EtatCompteRequest(Boolean actif) {
}

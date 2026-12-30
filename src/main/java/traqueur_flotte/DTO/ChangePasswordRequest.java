package traqueur_flotte.DTO;

import com.fasterxml.jackson.annotation.JsonAlias;

import io.swagger.v3.oas.annotations.media.Schema;

/** Mot de passe actuel et nouveau mot de passe, pour le changement authentifié. */
@Schema(name = "ChangePasswordRequest", description = "Le nouveau mot de passe doit avoir au moins 8 caractères.")
public record ChangePasswordRequest(
	@Schema(description = "Mot de passe actuel (ancien nom accepté : ancienMotDePasse)", example = "Secret123", requiredMode = Schema.RequiredMode.REQUIRED)
	@JsonAlias("ancienMotDePasse") String motDePasseActuel,
	@Schema(description = "Nouveau mot de passe d'au moins 8 caractères", example = "AutreSecret123", requiredMode = Schema.RequiredMode.REQUIRED) String nouveauMotDePasse) {
}

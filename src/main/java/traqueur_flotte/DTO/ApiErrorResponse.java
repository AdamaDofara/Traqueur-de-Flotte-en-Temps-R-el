package traqueur_flotte.DTO;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Format d'erreur renvoyé par l'API : { "erreur": "…" }, avec "champ" quand l'erreur
 * porte sur un champ précis du corps envoyé (absent sinon).
 */
@Schema(name = "ApiError", description = "Message décrivant l'erreur retournée par l'API.")
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(
	@Schema(description = "Explication lisible de l'erreur", example = "Utilisateur introuvable.") String erreur,
	@Schema(description = "Champ du corps en cause, si l'erreur porte sur un champ précis", example = "email",
			requiredMode = Schema.RequiredMode.NOT_REQUIRED) String champ) {

	public ApiErrorResponse(String erreur) {
		this(erreur, null);
	}
}

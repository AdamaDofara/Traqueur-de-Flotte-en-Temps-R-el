package traqueur_flotte.controller;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.DTO.AlerteResponseDTO;
import traqueur_flotte.services.AlerteService;

@RestController
@RequestMapping("/api/conducteurs")
public class ConducteurController {

    private final AlerteService alerteService;

    public ConducteurController(AlerteService alerteService) {
        this.alerteService = alerteService;
    }

    @GetMapping("/{conducteurId}/alertes")
    @Operation(summary = "Consulter les alertes du conducteur connecté")
    @SecurityRequirement(name = "bearerAuth")
    public List<AlerteResponseDTO> listerAlertes(
            @PathVariable("conducteurId") Long conducteurId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        Long utilisateurId;
        try {
            utilisateurId = Long.valueOf(jwt.getSubject());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Identifiant JWT invalide."
            );
        }

        return alerteService.listerParConducteur(conducteurId, utilisateurId);
    }
}

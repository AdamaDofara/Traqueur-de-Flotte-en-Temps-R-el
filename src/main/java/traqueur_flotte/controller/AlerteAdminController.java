package traqueur_flotte.controller;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import traqueur_flotte.DTO.AlerteResponseDTO;
import traqueur_flotte.model.Role;
import traqueur_flotte.security.UtilisateurConnecte;
import traqueur_flotte.services.AlerteService;

// Vue de supervision : toutes les alertes, toutes flottes confondues.
@RestController
@RequestMapping("/api/alertes")
public class AlerteAdminController {

    private final AlerteService alerteService;
    private final UtilisateurConnecte utilisateurConnecte;

    public AlerteAdminController(AlerteService alerteService, UtilisateurConnecte utilisateurConnecte) {
        this.alerteService = alerteService;
        this.utilisateurConnecte = utilisateurConnecte;
    }

    @GetMapping
    @Operation(summary = "Consulter toutes les alertes (administrateur)")
    @SecurityRequirement(name = "bearerAuth")
    public List<AlerteResponseDTO> listerToutes(@AuthenticationPrincipal Jwt jwt) {
        utilisateurConnecte.exigerRole(jwt, Role.ADMINISTRATEUR);
        return alerteService.listerToutes();
    }
}

package traqueur_flotte.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestBody;

import traqueur_flotte.DTO.CreateFlotteDTO;
import traqueur_flotte.DTO.FlotteDTO;
import traqueur_flotte.DTO.FlotteDetailDTO;
import traqueur_flotte.DTO.UpdateFlotteDTO;

import traqueur_flotte.security.UtilisateurConnecte;
import traqueur_flotte.services.FlotteService;

import java.util.List;



@RestController
@RequestMapping("/flottes")
public class FlotteController {

    private final FlotteService flotteService;
    private final UtilisateurConnecte utilisateurConnecte;

    public FlotteController(FlotteService flotteService, UtilisateurConnecte utilisateurConnecte) {
        this.flotteService = flotteService;
        this.utilisateurConnecte = utilisateurConnecte;
    }

    @PostMapping
    public FlotteDTO creerFlotte(
        @RequestBody CreateFlotteDTO dto,
        @RequestParam Long gestionnaireId) {

        return flotteService.creerFlotte(dto, gestionnaireId);
    }

    @GetMapping("/gestionnaire/{gestionnaireId}")
    public List<FlotteDTO> getFlottesByGestionnaire(
            @PathVariable Long gestionnaireId) {

        return flotteService
            .getFlottesByGestionnaire(gestionnaireId);
    }

    @GetMapping
    public List<FlotteDTO> getAllFlottes() {
        return flotteService.getAllFlottes();
    }

    @GetMapping("/{flotteId}")
    public FlotteDetailDTO getFlotteById(
            @PathVariable Long flotteId,
            @RequestParam Long utilisateurId) {

        return flotteService
            .getFlotteById(flotteId, utilisateurId);
    }

    @PutMapping("/{flotteId}")
    @Operation(summary = "Modifier le nom et la zone d'une flotte (gestionnaire propriétaire)")
    @SecurityRequirement(name = "bearerAuth")
    public FlotteDTO modifierFlotte(
            @PathVariable Long flotteId,
            @RequestBody UpdateFlotteDTO dto,
            @AuthenticationPrincipal Jwt jwt) {

        return flotteService.modifierFlotte(
            flotteId, dto, utilisateurConnecte.exiger(jwt)
        );
    }

    @DeleteMapping("/{flotteId}")
    @Operation(summary = "Supprimer une flotte, ses véhicules et leurs alertes (gestionnaire propriétaire)")
    @SecurityRequirement(name = "bearerAuth")
    public ResponseEntity<Void> supprimerFlotte(
            @PathVariable Long flotteId,
            @AuthenticationPrincipal Jwt jwt) {

        flotteService.supprimerFlotte(flotteId, utilisateurConnecte.exiger(jwt));
        return ResponseEntity.noContent().build();
    }
}
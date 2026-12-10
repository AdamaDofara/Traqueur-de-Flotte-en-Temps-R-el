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
import traqueur_flotte.model.Role;
import traqueur_flotte.model.User;

import traqueur_flotte.security.UtilisateurConnecte;
import traqueur_flotte.services.FlotteService;

import java.util.List;



/**
 * Flottes. L'utilisateur est lu dans le JWT ; gestionnaireId et utilisateurId sont facultatifs
 * et, s'ils sont fournis, doivent désigner le compte connecté. L'administrateur consulte tout
 * mais ne modifie rien.
 */
@RestController
@RequestMapping("/flottes")
@SecurityRequirement(name = "bearerAuth")
public class FlotteController {

    private final FlotteService flotteService;
    private final UtilisateurConnecte utilisateurConnecte;

    public FlotteController(FlotteService flotteService, UtilisateurConnecte utilisateurConnecte) {
        this.flotteService = flotteService;
        this.utilisateurConnecte = utilisateurConnecte;
    }

    @PostMapping
    @Operation(summary = "Créer une flotte (gestionnaire connecté, 2 au maximum)")
    public FlotteDTO creerFlotte(
        @RequestBody CreateFlotteDTO dto,
        @RequestParam(required = false) Long gestionnaireId,
        @AuthenticationPrincipal Jwt jwt) {

        User utilisateur = utilisateurConnecte.exiger(jwt);
        utilisateurConnecte.verifierParametre(gestionnaireId, utilisateur, "gestionnaireId");

        return flotteService.creerFlotte(dto, utilisateur.getId());
    }

    @GetMapping("/gestionnaire/{gestionnaireId}")
    @Operation(summary = "Flottes d'un gestionnaire (lui-même ou administrateur)")
    public List<FlotteDTO> getFlottesByGestionnaire(
            @PathVariable Long gestionnaireId,
            @AuthenticationPrincipal Jwt jwt) {

        User utilisateur = utilisateurConnecte.exiger(jwt);
        if (utilisateur.getRole() != Role.ADMINISTRATEUR) {
            utilisateurConnecte.verifierParametre(gestionnaireId, utilisateur, "gestionnaireId");
        }

        return flotteService
            .getFlottesByGestionnaire(gestionnaireId);
    }

    @GetMapping
    @Operation(summary = "Flottes visibles : toutes pour l'administrateur, les siennes pour un gestionnaire")
    public List<FlotteDTO> getAllFlottes(@AuthenticationPrincipal Jwt jwt) {
        User utilisateur = utilisateurConnecte.exigerRole(
            jwt, Role.GESTIONNAIRE, Role.ADMINISTRATEUR
        );

        return utilisateur.getRole() == Role.ADMINISTRATEUR
            ? flotteService.getAllFlottes()
            : flotteService.getFlottesByGestionnaire(utilisateur.getId());
    }

    @GetMapping("/{flotteId}")
    @Operation(summary = "Détail d'une flotte (gestionnaire propriétaire ou administrateur)")
    public FlotteDetailDTO getFlotteById(
            @PathVariable Long flotteId,
            @RequestParam(required = false) Long utilisateurId,
            @AuthenticationPrincipal Jwt jwt) {

        User utilisateur = utilisateurConnecte.exiger(jwt);
        utilisateurConnecte.verifierParametre(utilisateurId, utilisateur, "utilisateurId");

        return flotteService
            .getFlotteById(flotteId, utilisateur.getId());
    }

    @PutMapping("/{flotteId}")
    @Operation(summary = "Modifier le nom et la zone d'une flotte (gestionnaire propriétaire)")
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
    public ResponseEntity<Void> supprimerFlotte(
            @PathVariable Long flotteId,
            @AuthenticationPrincipal Jwt jwt) {

        flotteService.supprimerFlotte(flotteId, utilisateurConnecte.exiger(jwt));
        return ResponseEntity.noContent().build();
    }
}
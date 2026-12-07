package traqueur_flotte.controller;

import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import traqueur_flotte.DTO.AlerteResponseDTO;
import traqueur_flotte.DTO.AssocierConducteurDTO;
import traqueur_flotte.DTO.ConducteurVehiculeDTO;
import traqueur_flotte.DTO.CreateVehiculeDTO;
import traqueur_flotte.DTO.UpdateVehiculeDTO;
import traqueur_flotte.DTO.VehiculeResponseDTO;
import traqueur_flotte.model.User;
import traqueur_flotte.security.UtilisateurConnecte;
import traqueur_flotte.services.AlerteService;
import traqueur_flotte.services.VehiculeService;

/**
 * Véhicules d'une flotte. Lecture : gestionnaire de la flotte ou administrateur.
 * Création, modification, suppression, association : gestionnaire de la flotte seulement
 * (l'administrateur est en lecture seule). L'utilisateur est lu dans le JWT.
 */
@RestController
@RequestMapping("/api/vehicules")
@SecurityRequirement(name = "bearerAuth")
public class VehiculeController {

    private final VehiculeService vehiculeService;
    private final AlerteService alerteService;
    private final UtilisateurConnecte utilisateurConnecte;

    public VehiculeController(
            VehiculeService vehiculeService,
            AlerteService alerteService,
            UtilisateurConnecte utilisateurConnecte) {
        this.vehiculeService = vehiculeService;
        this.alerteService = alerteService;
        this.utilisateurConnecte = utilisateurConnecte;
    }

    // UC14 - Ajouter un véhicule
    @PostMapping
    @Operation(summary = "Ajouter un véhicule à une flotte (gestionnaire de la flotte)")
    public ResponseEntity<VehiculeResponseDTO> creerVehicule(
            @RequestBody CreateVehiculeDTO dto,
            @AuthenticationPrincipal Jwt jwt) {

        User utilisateur = utilisateurConnecte.exiger(jwt);
        // Sans flotteId, le service renvoie un 400 lisible.
        if (dto != null && dto.getFlotteId() != null) {
            vehiculeService.verifierAccesFlotte(dto.getFlotteId(), utilisateur, true);
        }

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(vehiculeService.creerVehicule(dto));
    }

    // UC15 - Lister les véhicules d'une flotte
    @GetMapping("/flotte/{flotteId}")
    @Operation(summary = "Lister les véhicules d'une flotte (gestionnaire de la flotte ou administrateur)")
    public ResponseEntity<List<VehiculeResponseDTO>> getVehiculesParFlotte(
            @PathVariable Long flotteId,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesFlotte(flotteId, utilisateurConnecte.exiger(jwt), false);

        return ResponseEntity.ok(vehiculeService.getVehiculesParFlotte(flotteId));
    }

    // Le conducteur connecté consulte son véhicule et la zone de sa flotte
    @GetMapping("/conducteur/{conducteurId}")
    @Operation(summary = "Consulter le véhicule du conducteur connecté")
    public ResponseEntity<ConducteurVehiculeDTO> getVehiculeDuConducteur(
            @PathVariable Long conducteurId,
            @AuthenticationPrincipal Jwt jwt) {

        User utilisateur = utilisateurConnecte.exiger(jwt);
        if (!utilisateur.getId().equals(conducteurId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Accès réservé au conducteur concerné."
            );
        }

        return ResponseEntity.ok(
                vehiculeService.getVehiculeDuConducteur(conducteurId)
        );
    }

    // UC16 - Consulter le détail d'un véhicule
    @GetMapping("/{id}")
    @Operation(summary = "Consulter un véhicule (gestionnaire de la flotte ou administrateur)")
    public ResponseEntity<VehiculeResponseDTO> getVehicule(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesVehicule(id, utilisateurConnecte.exiger(jwt), false);

        return ResponseEntity.ok(vehiculeService.getVehicule(id));
    }

    // Alertes d'un véhicule, de la plus récente à la plus ancienne
    @GetMapping("/{id}/alertes")
    @Operation(summary = "Consulter les alertes d'un véhicule (gestionnaire de sa flotte ou administrateur)")
    public List<AlerteResponseDTO> listerAlertes(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        return alerteService.listerParVehicule(id, utilisateurConnecte.exiger(jwt));
    }

    // UC17 - Modifier un véhicule
    @PutMapping("/{id}")
    @Operation(summary = "Modifier un véhicule (gestionnaire de la flotte)")
    public ResponseEntity<VehiculeResponseDTO> modifierVehicule(
            @PathVariable Long id,
            @RequestBody UpdateVehiculeDTO dto,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesVehicule(id, utilisateurConnecte.exiger(jwt), true);

        return ResponseEntity.ok(vehiculeService.modifierVehicule(id, dto));
    }

    // UC18 - Supprimer un véhicule et ses alertes
    @DeleteMapping("/{id}")
    @Operation(summary = "Supprimer un véhicule et ses alertes (gestionnaire de la flotte)")
    public ResponseEntity<Void> supprimerVehicule(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesVehicule(id, utilisateurConnecte.exiger(jwt), true);
        vehiculeService.supprimerVehicule(id);

        return ResponseEntity.noContent().build();
    }

    // UC19 - Associer un conducteur
    @PutMapping("/{id}/conducteur")
    @Operation(summary = "Associer un conducteur au véhicule (gestionnaire de la flotte)")
    public ResponseEntity<VehiculeResponseDTO> associerConducteur(
            @PathVariable Long id,
            @RequestBody AssocierConducteurDTO dto,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesVehicule(id, utilisateurConnecte.exiger(jwt), true);

        return ResponseEntity.ok(
                vehiculeService.associerConducteur(id, dto == null ? null : dto.getConducteurId())
        );
    }

    // UC20 - Dissocier un conducteur
    @DeleteMapping("/{id}/conducteur")
    @Operation(summary = "Dissocier le conducteur du véhicule (gestionnaire de la flotte)")
    public ResponseEntity<VehiculeResponseDTO> dissocierConducteur(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        vehiculeService.verifierAccesVehicule(id, utilisateurConnecte.exiger(jwt), true);

        return ResponseEntity.ok(vehiculeService.dissocierConducteur(id));
    }
}

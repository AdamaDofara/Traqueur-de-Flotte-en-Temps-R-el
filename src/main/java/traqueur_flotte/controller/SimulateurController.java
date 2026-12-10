package traqueur_flotte.controller;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.DTO.PositionGpsRequest;
import traqueur_flotte.DTO.VehiculeSimuleDTO;
import traqueur_flotte.services.PositionService;
import traqueur_flotte.services.PositionService.PositionTraitee;
import traqueur_flotte.services.PositionWebSocketPublisher;
import traqueur_flotte.services.VehiculeService;

@RestController
@Profile("websocket-demo")
@RequestMapping("/api/simulateur")
public class SimulateurController {

    private final PositionService positionService;
    private final PositionWebSocketPublisher diffuseur;
    private final VehiculeService vehiculeService;
    private final byte[] cleServeur;

    public SimulateurController(
            PositionService positionService,
            PositionWebSocketPublisher diffuseur,
            VehiculeService vehiculeService,
            @Value("${SIMULATEUR_API_KEY:}") String cleServeur
    ) {
        this.positionService = positionService;
        this.diffuseur = diffuseur;
        this.vehiculeService = vehiculeService;
        this.cleServeur = cleServeur.isBlank()
                ? new byte[0] : cleServeur.getBytes(StandardCharsets.UTF_8);
    }

    // Liste des véhicules à animer, avec la zone de leur flotte. Remplace la lecture
    // de GET /flottes et GET /api/vehicules/flotte/{id}, qui exigent désormais un JWT.
    @GetMapping("/vehicules")
    public List<VehiculeSimuleDTO> listerVehicules(
            @RequestHeader(name = "X-Simulateur-Key", required = false) String cle
    ) {
        verifierCle(cle);
        return vehiculeService.listerVehiculesSimules();
    }

    @PostMapping("/positions")
    public List<ResultatPosition> recevoirPositions(
            @RequestHeader(name = "X-Simulateur-Key", required = false) String cle,
            @RequestBody List<PositionSimulee> lot
    ) {
        verifierCle(cle);
        List<ResultatPosition> resultats = new ArrayList<>(lot.size());

        // Chaque point est traité indépendamment. Un rejet métier ne bloque pas
        // les positions valides du même lot.
        for (int index = 0; index < lot.size(); index++) {
            PositionSimulee point = lot.get(index);
            if (point == null) {
                resultats.add(new ResultatPosition(index, null, false, "Point manquant."));
                continue;
            }

            PositionTraitee position;
            try {
                position = positionService.preparerPositionSimulee(
                        new PositionGpsRequest(
                                point.vehiculeId(), point.latitude(), point.longitude(),
                                point.vitesseKmh()
                        )
                );
            } catch (IllegalArgumentException exception) {
                resultats.add(new ResultatPosition(index, point.vehiculeId(), false,
                        exception.getMessage()));
                continue;
            }

            diffuseur.diffuser(position.message(), position.conducteurId());
            resultats.add(new ResultatPosition(index, point.vehiculeId(), true, null));
        }

        return resultats;
    }

    private void verifierCle(String cle) {
        if (cleServeur.length == 0) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "API du simulateur indisponible.");
        }
        if (cle == null || !MessageDigest.isEqual(
                cleServeur, cle.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Clé du simulateur manquante ou invalide.");
        }
    }

    // L'heure d'émission est acceptée. Le backend garde son heure de réception
    // pour les positions et les alertes. vitesseKmh est facultative.
    public record PositionSimulee(
            Long vehiculeId, Double latitude, Double longitude, String timestamp,
            Double vitesseKmh
    ) {
    }

    public record ResultatPosition(
            int index, Long vehiculeId, boolean accepte, String erreur
    ) {
    }
}
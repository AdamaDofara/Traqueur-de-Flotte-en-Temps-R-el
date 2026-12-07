package traqueur_flotte.controller;

import org.springframework.context.annotation.Profile;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;

import traqueur_flotte.DTO.PositionGpsRequest;
import traqueur_flotte.services.PositionService;
import traqueur_flotte.services.PositionService.PositionTraitee;
import traqueur_flotte.services.PositionWebSocketPublisher;

import java.security.Principal;

@Controller
@Profile("websocket-demo")
public class PositionWebSocketController {

    private final PositionService positionService;
    private final PositionWebSocketPublisher diffuseur;

    public PositionWebSocketController(
            PositionService positionService,
            PositionWebSocketPublisher diffuseur
    ) {
        this.positionService = positionService;
        this.diffuseur = diffuseur;
    }

    @MessageMapping("/positions")
    public void recevoirPosition(PositionGpsRequest demande, Principal utilisateur) {
        Long conducteurId = Long.valueOf(utilisateur.getName());
        PositionTraitee position = positionService.preparerPosition(demande, conducteurId);

        diffuseur.diffuser(position.message(), position.conducteurId());
    }

    @MessageExceptionHandler(IllegalArgumentException.class)
    @SendToUser(value = "/queue/positions-erreurs", broadcast = false)
    public String positionInvalide(IllegalArgumentException erreur) {
        return erreur.getMessage();
    }
}
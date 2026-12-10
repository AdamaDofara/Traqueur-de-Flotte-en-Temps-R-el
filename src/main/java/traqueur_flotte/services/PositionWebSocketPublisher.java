package traqueur_flotte.services;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import traqueur_flotte.DTO.PositionGpsMessage;

@Component
@Profile("websocket-demo")
public class PositionWebSocketPublisher {

    private static final Logger LOGGER =
            LoggerFactory.getLogger(PositionWebSocketPublisher.class);

    private final SimpMessagingTemplate messagerie;

    public PositionWebSocketPublisher(SimpMessagingTemplate messagerie) {
        this.messagerie = messagerie;
    }

    public void diffuser(PositionGpsMessage position, Long conducteurId) {
        // Les deux contrôleurs appellent ce composant après la transaction.
        envoyer("/topic/flottes/" + position.flotteId() + "/positions", position);

        // Le conducteur suit sa propre position sur un canal qui lui est réservé.
        if (conducteurId != null) {
            envoyer("/topic/conducteur/" + conducteurId + "/positions", position);
        }
    }

    private void envoyer(String destination, PositionGpsMessage position) {
        try {
            messagerie.convertAndSend(destination, position);
        } catch (MessagingException exception) {
            LOGGER.warn("Position du véhicule {} enregistrée, mais diffusion impossible sur {}.",
                    position.vehiculeId(), destination, exception);
        }
    }
}
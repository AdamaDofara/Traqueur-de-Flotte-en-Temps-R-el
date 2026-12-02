package traqueur_flotte.services;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import traqueur_flotte.DTO.AlerteNotificationDTO;
import traqueur_flotte.DTO.AlerteNotificationDTO.Type;
import traqueur_flotte.services.ZoneFlotteService.NotificationAlerte;

@Component
@Profile("websocket-demo")
public class AlerteWebSocketPublisher {

    private static final Logger LOGGER =
            LoggerFactory.getLogger(AlerteWebSocketPublisher.class);

    // Les phrases affichent l'heure locale. Le JSON garde l'horodatage UTC.
    private static final ZoneId FUSEAU_AFFICHAGE = ZoneId.of("Europe/Paris");

    private static final DateTimeFormatter DATE_ET_HEURE = DateTimeFormatter
            .ofPattern("d MMMM uuuu 'à' HH 'h' mm 'min' ss 's'", Locale.FRANCE)
            .withZone(FUSEAU_AFFICHAGE);

    private static final DateTimeFormatter HEURE = DateTimeFormatter
            .ofPattern("HH 'h' mm", Locale.FRANCE)
            .withZone(FUSEAU_AFFICHAGE);

    private final SimpMessagingTemplate messagerie;

    public AlerteWebSocketPublisher(SimpMessagingTemplate messagerie) {
        this.messagerie = messagerie;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void diffuser(NotificationAlerte evenement) {
        AlerteNotificationDTO notification = evenement.message();

        // Le gestionnaire reçoit la sortie et le retour.
        if (notification.type() != Type.RAPPEL) {
            String destination = "/topic/flottes/" + notification.flotteId() + "/alertes";
            envoyer(destination, pourGestionnaire(notification));
        }

        // Le conducteur reçoit aussi un rappel à chaque nouveau point hors zone.
        if (evenement.conducteurId() != null) {
            String destination = "/topic/conducteur/" + evenement.conducteurId() + "/alertes";
            envoyer(destination, pourConducteur(notification));
        }
    }

    private AlerteNotificationDTO pourGestionnaire(AlerteNotificationDTO notification) {
        boolean sortie = notification.type() == Type.OUVERTE;
        String immatriculation = notification.immatriculation();
        String titre = (sortie ? "Sortie de zone · " : "Retour dans la zone · ")
                + immatriculation;

        String action = sortie
                ? "est sorti de la zone autorisée"
                : "est rentré dans la zone autorisée";

        String dateEtHeure = DATE_ET_HEURE.format(Instant.parse(notification.horodatage()));
        String latitude = formaterCoordonnee(notification.latitude(), "N", "S");
        String longitude = formaterCoordonnee(notification.longitude(), "E", "O");

        String message = "Le véhicule %s de la flotte %s %s le %s, aux coordonnées %s, %s."
                .formatted(immatriculation, notification.flotteId(), action,
                        dateEtHeure, latitude, longitude);

        return notification.avecTexte(titre, message);
    }

    private AlerteNotificationDTO pourConducteur(AlerteNotificationDTO notification) {
        String immatriculation = notification.immatriculation();

        // L'heure figure uniquement dans le texte de la première notification.
        return switch (notification.type()) {
            case OUVERTE -> {
                String heureSortie = HEURE.format(Instant.parse(notification.horodatage()));
                yield notification.avecTexte(
                        "Sortie de zone · " + immatriculation,
                        "Vous êtes sorti de la zone autorisée à %s. Revenez dans la zone autorisée."
                                .formatted(heureSortie)
                );
            }
            case RAPPEL -> notification.avecTexte(
                    "Toujours hors zone · " + immatriculation,
                    "Vous êtes toujours hors de la zone autorisée. Revenez dans la zone autorisée."
            );
            case CLOTUREE -> notification.avecTexte(
                    "Retour confirmé · " + immatriculation,
                    "Vous êtes de retour dans la zone autorisée. L’alerte est clôturée."
            );
        };
    }

    private String formaterCoordonnee(double valeur, String positif, String negatif) {
        return String.format(Locale.FRANCE, "%.4f° %s",
                Math.abs(valeur), valeur < 0 ? negatif : positif);
    }

    private void envoyer(String destination, AlerteNotificationDTO notification) {
        try {
            messagerie.convertAndSend(destination, notification);
        } catch (MessagingException exception) {
            LOGGER.warn(
                    "Impossible de diffuser la notification {} de l'alerte {}.",
                    notification.type(), notification.alerteId(), exception
            );
        }
    }
}
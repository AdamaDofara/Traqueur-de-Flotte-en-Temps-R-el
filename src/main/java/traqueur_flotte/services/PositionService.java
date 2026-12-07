package traqueur_flotte.services;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import traqueur_flotte.DTO.PositionGpsMessage;
import traqueur_flotte.DTO.PositionGpsRequest;
import traqueur_flotte.model.Flotte;
import traqueur_flotte.model.User;
import traqueur_flotte.model.Vehicule;
import traqueur_flotte.repository.VehiculeRepository;

@Service
@Profile("websocket-demo")
public class PositionService {

    // Au-delà, la vitesse est jugée aberrante (saut GPS) et ignorée.
    private static final double VITESSE_MAX_KMH = 250;
    // Écart entre deux positions pour lequel une vitesse calculée a du sens.
    private static final double ECART_MIN_SECONDES = 1;
    private static final double ECART_MAX_SECONDES = 120;

    private final VehiculeRepository vehiculeRepository;
    private final ZoneFlotteService zoneFlotteService;

    public PositionService(
            VehiculeRepository vehiculeRepository,
            ZoneFlotteService zoneFlotteService
    ) {
        this.vehiculeRepository = vehiculeRepository;
        this.zoneFlotteService = zoneFlotteService;
    }

    // Le message diffusé et le conducteur du véhicule, qui reçoit aussi sa position.
    public record PositionTraitee(PositionGpsMessage message, Long conducteurId) {
    }

    @Transactional
    public PositionTraitee preparerPosition(PositionGpsRequest demande, Long conducteurId) {
        return traiter(demande, conducteurId, false);
    }

    @Transactional
    public PositionTraitee preparerPositionSimulee(PositionGpsRequest demande) {
        return traiter(demande, null, true);
    }

    // Chaque appel HTTP pour un point passe par la transaction de ce service.
    private PositionTraitee traiter(
            PositionGpsRequest demande, Long conducteurId, boolean simulation
    ) {
        if (demande == null || demande.vehiculeId() == null || demande.vehiculeId() <= 0) {
            throw new IllegalArgumentException("L'identifiant du véhicule doit être positif.");
        }

        verifierCoordonnee(demande.latitude(), -90, 90, "latitude");
        verifierCoordonnee(demande.longitude(), -180, 180, "longitude");

        Vehicule vehicule = vehiculeRepository.findVehiculeById(demande.vehiculeId())
                .orElseThrow(() -> new IllegalArgumentException("Véhicule introuvable."));

        User conducteur = vehicule.getConducteur();
        if (simulation && conducteur == null) {
            throw new IllegalArgumentException("Ce véhicule n'a aucun conducteur affecté.");
        }
        // Véhicule désactivé (compte du conducteur désactivé) : le simulateur ne l'anime plus.
        if (simulation && !Boolean.TRUE.equals(vehicule.getActif())) {
            throw new IllegalArgumentException("Ce véhicule n'est pas actif.");
        }
        if (!simulation && (conducteur == null || !conducteur.getId().equals(conducteurId))) {
            throw new IllegalArgumentException("Ce véhicule n'est pas affecté à ton compte.");
        }

        Flotte flotte = vehicule.getFlotte();
        if (flotte == null) {
            throw new IllegalArgumentException("Ce véhicule n'est associé à aucune flotte.");
        }

        Instant recueA = Instant.now().truncatedTo(ChronoUnit.MICROS);
        // Calculée avant enregistrerPosition, qui remplace la position précédente.
        Double vitesseKmh = vitesse(demande, vehicule, recueA);
        vehicule.enregistrerPosition(demande.latitude(), demande.longitude(), recueA, vitesseKmh);

        zoneFlotteService.traiterPosition(
                vehicule, flotte, demande.latitude(), demande.longitude(), recueA
        );

        PositionGpsMessage message = new PositionGpsMessage(
                vehicule.getId(),
                flotte.getId(),
                demande.latitude(),
                demande.longitude(),
                recueA.toString(),
                vitesseKmh
        );
        return new PositionTraitee(message, conducteur.getId());
    }

    /**
     * Vitesse fournie (simulateur, GPS) si elle est plausible ; sinon calculée depuis la position
     * précédente quand l'écart de temps le permet ; sinon inconnue (null).
     */
    static Double vitesse(PositionGpsRequest demande, Vehicule vehicule, Instant recueA) {
        Double fournie = demande.vitesseKmh();
        if (fournie != null && Double.isFinite(fournie)
                && fournie >= 0 && fournie <= VITESSE_MAX_KMH) {
            return arrondir(fournie);
        }

        Instant precedente = vehicule.getDernierePositionRecueA();
        if (precedente == null || vehicule.getDerniereLatitude() == null
                || vehicule.getDerniereLongitude() == null) {
            return null;
        }

        double secondes = Duration.between(precedente, recueA).toMillis() / 1000.0;
        if (secondes < ECART_MIN_SECONDES || secondes > ECART_MAX_SECONDES) {
            return null;
        }

        double metres = Geo.distanceMetres(
                vehicule.getDerniereLatitude(), vehicule.getDerniereLongitude(),
                demande.latitude(), demande.longitude()
        );
        double calculee = metres / secondes * 3.6;
        return calculee <= VITESSE_MAX_KMH ? arrondir(calculee) : null;
    }

    private static double arrondir(double kmh) {
        return Math.round(kmh * 10) / 10.0;
    }

    private void verifierCoordonnee(Double valeur, double min, double max, String nom) {
        if (valeur == null || !Double.isFinite(valeur) || valeur < min || valeur > max) {
            throw new IllegalArgumentException(
                    "La " + nom + " doit être comprise entre " + min + " et " + max + "."
            );
        }
    }
}
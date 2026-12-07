package traqueur_flotte.services;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.DTO.AlerteResponseDTO;
import traqueur_flotte.model.Alerte;
import traqueur_flotte.model.Flotte;
import traqueur_flotte.model.Role;
import traqueur_flotte.model.User;
import traqueur_flotte.model.Vehicule;
import traqueur_flotte.repository.AlerteRepository;
import traqueur_flotte.repository.FlotteRepository;
import traqueur_flotte.repository.UserRepository;

@Service
public class AlerteService {

    private final AlerteRepository alerteRepository;
    private final FlotteRepository flotteRepository;
    private final UserRepository userRepository;

    public AlerteService(
            AlerteRepository alerteRepository,
            FlotteRepository flotteRepository,
            UserRepository userRepository
    ) {
        this.alerteRepository = alerteRepository;
        this.flotteRepository = flotteRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<AlerteResponseDTO> listerParFlotte(Long flotteId, Long utilisateurId) {
        User utilisateur = userRepository.findById(utilisateurId)
                .filter(User::isActif)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "Compte inaccessible."
                ));

        verifierAccesFlotte(flotteId, utilisateur);

        return alerteRepository
                .findByVehicule_Flotte_IdOrderByHorodatageSortieDescIdDesc(flotteId)
                .stream()
                .map(this::versDto)
                .toList();
    }

    // Alertes déclenchées pendant que le conducteur conduisait, quel que soit le véhicule.
    @Transactional(readOnly = true)
    public List<AlerteResponseDTO> listerParConducteur(Long conducteurId, Long utilisateurId) {
        if (!conducteurId.equals(utilisateurId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Accès réservé au conducteur concerné."
            );
        }

        userRepository.findById(utilisateurId)
                .filter(User::isActif)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "Compte inaccessible."
                ));

        return alerteRepository
                .findByConducteur_IdOrderByHorodatageSortieDescIdDesc(conducteurId)
                .stream()
                .map(this::versDto)
                .toList();
    }

    private void verifierAccesFlotte(Long flotteId, User utilisateur) {
        if (utilisateur.getRole() == Role.ADMINISTRATEUR) {
            if (!flotteRepository.existsById(flotteId)) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Flotte introuvable."
                );
            }
            return;
        }

        if (utilisateur.getRole() == Role.GESTIONNAIRE
                && flotteRepository.existsByIdAndGestionnaire_Id(
                        flotteId, utilisateur.getId()
                )) {
            return;
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Accès à cette flotte interdit."
        );
    }

    private AlerteResponseDTO versDto(Alerte alerte) {
        Vehicule vehicule = alerte.getVehicule();
        Flotte flotte = vehicule.getFlotte();
        User gestionnaire = flotte == null ? null : flotte.getGestionnaire();
        User conducteur = alerte.getConducteur();

        return new AlerteResponseDTO(
                alerte.getId(),
                vehicule.getId(),
                enUtc(alerte.getHorodatageSortie()),
                alerte.getLatitudeSortie(),
                alerte.getLongitudeSortie(),
                enUtc(alerte.getHorodatageEntree()),
                alerte.getLatitudeEntree(),
                alerte.getLongitudeEntree(),
                vehicule.getImmatriculation(),
                flotte == null ? null : flotte.getId(),
                flotte == null ? null : flotte.getNom(),
                conducteur == null ? null : conducteur.getId(),
                conducteur == null ? null : conducteur.getPrenom(),
                conducteur == null ? null : conducteur.getNom(),
                gestionnaire == null ? null : gestionnaire.getId(),
                gestionnaire == null ? null : gestionnaire.getPrenom(),
                gestionnaire == null ? null : gestionnaire.getNom()
        );
    }

    // Les horodatages des alertes sont enregistrés en UTC (ZoneFlotteService).
    private static Instant enUtc(LocalDateTime horodatage) {
        return horodatage == null ? null : horodatage.toInstant(ZoneOffset.UTC);
    }
}
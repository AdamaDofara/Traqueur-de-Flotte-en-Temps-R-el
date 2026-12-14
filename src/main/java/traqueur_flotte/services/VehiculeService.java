package traqueur_flotte.services;

import java.time.Instant;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.DTO.ConducteurVehiculeDTO;
import traqueur_flotte.DTO.CreateVehiculeDTO;
import traqueur_flotte.DTO.UpdateVehiculeDTO;
import traqueur_flotte.DTO.VehiculeResponseDTO;
import traqueur_flotte.DTO.VehiculeSimuleDTO;
import traqueur_flotte.model.Flotte;
import traqueur_flotte.model.Role;
import traqueur_flotte.model.User;
import traqueur_flotte.model.Vehicule;
import traqueur_flotte.repository.AlerteRepository;
import traqueur_flotte.repository.FlotteRepository;
import traqueur_flotte.repository.UserRepository;
import traqueur_flotte.repository.VehiculeRepository;

@Service
public class VehiculeService {

    private final VehiculeRepository vehiculeRepository;
    private final FlotteRepository flotteRepository;
    private final UserRepository userRepository;
    private final AlerteRepository alerteRepository;

    public VehiculeService(
            VehiculeRepository vehiculeRepository,
            FlotteRepository flotteRepository,
            UserRepository userRepository,
            AlerteRepository alerteRepository) {

        this.vehiculeRepository = vehiculeRepository;
        this.flotteRepository = flotteRepository;
        this.userRepository = userRepository;
        this.alerteRepository = alerteRepository;
    }

    // UC14 - Ajouter un véhicule à une flotte
    @Transactional
    public VehiculeResponseDTO creerVehicule(CreateVehiculeDTO dto) {

        if (dto == null) {
            throw requeteInvalide("Les informations du véhicule sont obligatoires.");
        }
        String immatriculation = immatriculationObligatoire(dto.getImmatriculation());
        if (dto.getType() == null) {
            throw requeteInvalide("Le type du véhicule est obligatoire (VOITURE, CAMION ou MOTO).");
        }
        if (dto.getFlotteId() == null) {
            throw requeteInvalide("La flotte du véhicule est obligatoire.");
        }

        if (vehiculeRepository.existsByImmatriculation(immatriculation)) {
            throw immatriculationDejaUtilisee();
        }

        Flotte flotte = flotteRepository.findById(dto.getFlotteId())
                .orElseThrow(() -> introuvable("Flotte introuvable."));

        Vehicule vehicule = new Vehicule();

        vehicule.setImmatriculation(immatriculation);
        vehicule.setType(dto.getType());
        vehicule.setActif(false);
        vehicule.setFlotte(flotte);

        Vehicule vehiculeSauvegarde = vehiculeRepository.save(vehicule);

        return convertirEnDTO(vehiculeSauvegarde);
    }

    // UC15 - Consulter les véhicules d'une flotte
    @Transactional(readOnly = true)
    public List<VehiculeResponseDTO> getVehiculesParFlotte(Long flotteId) {

        return vehiculeRepository.findByFlotteId(flotteId)
                .stream()
                .map(vehicule -> convertirEnDTO(vehicule, true))
                .toList();
    }

    // UC16 - Consulter le détail d'un véhicule
    @Transactional(readOnly = true)
    public VehiculeResponseDTO getVehicule(Long id) {

        return convertirEnDTO(trouverVehicule(id));
    }

    // UC17 - Modifier un véhicule
    @Transactional
    public VehiculeResponseDTO modifierVehicule(
            Long id,
            UpdateVehiculeDTO dto) {

        if (dto == null) {
            throw requeteInvalide("Les informations du véhicule sont obligatoires.");
        }
        String immatriculation = immatriculationObligatoire(dto.getImmatriculation());
        if (dto.getType() == null) {
            throw requeteInvalide("Le type du véhicule est obligatoire (VOITURE, CAMION ou MOTO).");
        }

        Vehicule vehicule = trouverVehicule(id);

        if (!vehicule.getImmatriculation().equals(immatriculation)
                && vehiculeRepository.existsByImmatriculation(immatriculation)) {

            throw immatriculationDejaUtilisee();
        }

        vehicule.setImmatriculation(immatriculation);
        vehicule.setType(dto.getType());

        Vehicule vehiculeSauvegarde = vehiculeRepository.save(vehicule);

        return convertirEnDTO(vehiculeSauvegarde);
    }

    // UC18 - Supprimer un véhicule et ses alertes (le compte du conducteur est conservé)
    @Transactional
    public void supprimerVehicule(Long id) {

        // Même verrou que PositionService : pas de nouvelle alerte pendant la suppression.
        Vehicule vehicule = vehiculeRepository.findVehiculeById(id)
                .orElseThrow(() -> introuvable("Véhicule introuvable."));

        alerteRepository.supprimerParVehicule(id);
        vehiculeRepository.delete(vehicule);
    }

    // UC19 - Associer un conducteur
    @Transactional
    public VehiculeResponseDTO associerConducteur(
            Long vehiculeId,
            Long conducteurId) {

        if (conducteurId == null) {
            throw requeteInvalide("Le conducteur à associer est obligatoire.");
        }

        Vehicule vehicule = trouverVehicule(vehiculeId);

        User conducteur = userRepository.findById(conducteurId)
                .orElseThrow(() -> introuvable("Utilisateur introuvable."));

        if (conducteur.getRole() != Role.CONDUCTEUR) {
            throw requeteInvalide("Cet utilisateur n'est pas un conducteur.");
        }

        vehiculeRepository.findByConducteurId(conducteurId)
                .ifPresent(autre -> {
                    throw conflit("Ce conducteur est déjà associé au véhicule "
                            + autre.getImmatriculation() + ".");
                });

        if (vehicule.getConducteur() != null) {
            throw conflit("Ce véhicule a déjà un conducteur. Dissociez-le d'abord.");
        }

        vehicule.setConducteur(conducteur);
        // Seul un véhicule avec conducteur est suivi (et animé par le simulateur).
        vehicule.setActif(true);

        Vehicule vehiculeSauvegarde = vehiculeRepository.save(vehicule);

        return convertirEnDTO(vehiculeSauvegarde);
    }

    // UC20 - Dissocier un conducteur
    @Transactional
    public VehiculeResponseDTO dissocierConducteur(Long vehiculeId) {

        Vehicule vehicule = trouverVehicule(vehiculeId);

        vehicule.setConducteur(null);
        vehicule.setActif(false);

        Vehicule vehiculeSauvegarde = vehiculeRepository.save(vehicule);

        return convertirEnDTO(vehiculeSauvegarde);
    }

    // Véhicule du conducteur connecté, avec la zone de sa flotte
    @Transactional(readOnly = true)
    public ConducteurVehiculeDTO getVehiculeDuConducteur(Long conducteurId) {

        Vehicule vehicule = vehiculeRepository.findByConducteurId(conducteurId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Aucun véhicule n'est associé à ce conducteur."
                ));

        Flotte flotte = vehicule.getFlotte();
        Instant recueA = vehicule.getDernierePositionRecueA();

        return new ConducteurVehiculeDTO(
                vehicule.getId(),
                vehicule.getImmatriculation(),
                vehicule.getType(),
                vehicule.getActif(),
                flotte == null ? null : flotte.getId(),
                flotte == null ? null : flotte.getNom(),
                flotte == null ? null : flotte.getCentreLatitude(),
                flotte == null ? null : flotte.getCentreLongitude(),
                flotte == null ? null : flotte.getRayonMetres(),
                vehicule.getDerniereLatitude(),
                vehicule.getDerniereLongitude(),
                recueA == null ? null : recueA.toString(),
                vehicule.getDerniereVitesseKmh()
        );
    }

    // ---------------------------------------------------------------- contrôle d'accès

    /**
     * Gestionnaire propriétaire de la flotte : lecture et modification.
     * Administrateur : lecture seule. Autres comptes : 403. Flotte inconnue : 404.
     */
    @Transactional(readOnly = true)
    public void verifierAccesFlotte(Long flotteId, User utilisateur, boolean modification) {
        Flotte flotte = flotteRepository.findById(flotteId)
                .orElseThrow(() -> introuvable("Flotte introuvable."));
        verifierAcces(flotte, utilisateur, modification);
    }

    /** Même règle que verifierAccesFlotte, pour la flotte du véhicule. Véhicule inconnu : 404. */
    @Transactional(readOnly = true)
    public void verifierAccesVehicule(Long vehiculeId, User utilisateur, boolean modification) {
        verifierAcces(trouverVehicule(vehiculeId).getFlotte(), utilisateur, modification);
    }

    private static void verifierAcces(Flotte flotte, User utilisateur, boolean modification) {
        boolean proprietaire = utilisateur.getRole() == Role.GESTIONNAIRE
                && flotte != null
                && flotte.getGestionnaire() != null
                && flotte.getGestionnaire().getId().equals(utilisateur.getId());
        if (proprietaire) {
            return;
        }

        boolean administrateur = utilisateur.getRole() == Role.ADMINISTRATEUR;
        if (administrateur && !modification) {
            return;
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                administrateur
                        ? "L'administrateur a un accès en lecture seule."
                        : modification
                                ? "Seul le gestionnaire de cette flotte peut modifier ses véhicules."
                                : "Accès à cette flotte interdit.");
    }

    // ---------------------------------------------------------------- simulateur

    /** Véhicules à animer : actifs, avec un conducteur, dans une flotte qui a une zone. */
    @Transactional(readOnly = true)
    public List<VehiculeSimuleDTO> listerVehiculesSimules() {
        return vehiculeRepository.findVehiculesSimulables()
                .stream()
                .map(vehicule -> new VehiculeSimuleDTO(
                        vehicule.getId(),
                        vehicule.getFlotte().getId(),
                        vehicule.getFlotte().getCentreLatitude(),
                        vehicule.getFlotte().getCentreLongitude(),
                        vehicule.getFlotte().getRayonMetres()
                ))
                .toList();
    }

    private Vehicule trouverVehicule(Long id) {
        return vehiculeRepository.findById(id)
                .orElseThrow(() -> introuvable("Véhicule introuvable."));
    }

    private String immatriculationObligatoire(String immatriculation) {
        if (immatriculation == null || immatriculation.isBlank()) {
            throw requeteInvalide("L'immatriculation est obligatoire.");
        }
        return immatriculation.trim();
    }

    private static ResponseStatusException immatriculationDejaUtilisee() {
        return conflit("Cette immatriculation est déjà utilisée.");
    }

    private static ResponseStatusException introuvable(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private static ResponseStatusException conflit(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException requeteInvalide(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    // Conversion Entity -> DTO
    private VehiculeResponseDTO convertirEnDTO(Vehicule vehicule) {
        return convertirEnDTO(vehicule, false);
    }

    private VehiculeResponseDTO convertirEnDTO(Vehicule vehicule, boolean inclureContact) {

        Long flotteId = null;
        Long conducteurId = null;
        User conducteur = vehicule.getConducteur();

        if (vehicule.getFlotte() != null) {
            flotteId = vehicule.getFlotte().getId();
        }

        if (conducteur != null) {
            conducteurId = conducteur.getId();
        }

        VehiculeResponseDTO dto = new VehiculeResponseDTO(
                vehicule.getId(),
                vehicule.getImmatriculation(),
                vehicule.getType(),
                vehicule.getActif(),
                flotteId,
                conducteurId
        );
        if (conducteur != null) {
            dto.setConducteurPrenom(conducteur.getPrenom());
            dto.setConducteurNom(conducteur.getNom());
            if (inclureContact) {
                dto.renseignerContactConducteur(conducteur.getEmail(), conducteur.getTelephone());
            }
        }
        return dto;
    }
}

package traqueur_flotte.services;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.model.Flotte;
import traqueur_flotte.model.User;
import traqueur_flotte.model.Vehicule;
import traqueur_flotte.model.Role;

import traqueur_flotte.repository.AlerteRepository;
import traqueur_flotte.repository.FlotteRepository;
import traqueur_flotte.repository.UserRepository;
import traqueur_flotte.repository.VehiculeRepository;

import traqueur_flotte.DTO.CreateFlotteDTO;
import traqueur_flotte.DTO.FlotteDTO;
import traqueur_flotte.DTO.FlotteDetailDTO;
import traqueur_flotte.DTO.UpdateFlotteDTO;
import traqueur_flotte.DTO.VehiculeDTO;


@Service
public class FlotteService {

    private final FlotteRepository flotteRepository;
    private final UserRepository userRepository;
    private final VehiculeRepository vehiculeRepository;
    private final AlerteRepository alerteRepository;


    // Constructeur
    public FlotteService(
            FlotteRepository flotteRepository,
            UserRepository userRepository,
            VehiculeRepository vehiculeRepository,
            AlerteRepository alerteRepository) {

        this.flotteRepository = flotteRepository;
        this.userRepository = userRepository;
        this.vehiculeRepository = vehiculeRepository;
        this.alerteRepository = alerteRepository;
    }


    // =========================================================
    // UC09 - Créer une flotte
    // =========================================================

    @Transactional
    public FlotteDTO creerFlotte(
            CreateFlotteDTO dto,
            Long gestionnaireId) {

        // Le nom est obligatoire
        if (dto.getNom() == null || dto.getNom().isBlank()) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Une flotte doit obligatoirement avoir un nom"
            );
        }


        validerZone(
            dto.getCentreLatitude(),
            dto.getCentreLongitude(),
            dto.getRayonMetres()
        );


        // Vérifier que l'utilisateur existe
        User gestionnaire = userRepository
            .findById(gestionnaireId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Gestionnaire introuvable"
                )
            );


        // Vérifier que l'utilisateur est bien gestionnaire
        if (gestionnaire.getRole() != Role.GESTIONNAIRE) {

            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Seul un gestionnaire peut créer une flotte"
            );
        }


        // Maximum 2 flottes par gestionnaire
        if (flotteRepository.countByGestionnaireId(gestionnaireId) >= 2) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Un gestionnaire ne peut pas posséder plus de 2 flottes"
            );
        }


        // Un gestionnaire ne peut pas avoir deux flottes du même nom
        if (flotteRepository.existsByNomAndGestionnaireId(
                dto.getNom(),
                gestionnaireId)) {

            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Une flotte avec ce nom existe déjà"
            );
        }


        // Création de la flotte
        Flotte flotte = new Flotte();

        flotte.setNom(dto.getNom());
        flotte.setCentreLatitude(dto.getCentreLatitude());
        flotte.setCentreLongitude(dto.getCentreLongitude());
        flotte.setRayonMetres(dto.getRayonMetres());
        flotte.setGestionnaire(gestionnaire);


        // Sauvegarde en base de données
        Flotte flotteSauvegardee =
            flotteRepository.save(flotte);


        // On retourne un DTO et non directement l'entité
        return convertirEnDTO(flotteSauvegardee);
    }


    // =========================================================
    // UC10 - Récupérer les flottes d'un gestionnaire
    // =========================================================

    @Transactional(readOnly = true)
    public List<FlotteDTO> getFlottesByGestionnaire(
            Long gestionnaireId) {

        // Vérifier que le gestionnaire existe
        User gestionnaire = userRepository
            .findById(gestionnaireId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Gestionnaire introuvable"
                )
            );


        // Vérifier son rôle
        if (gestionnaire.getRole() != Role.GESTIONNAIRE) {

            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Cet utilisateur n'est pas un gestionnaire"
            );
        }


        List<Flotte> flottes =
            flotteRepository.findByGestionnaireId(gestionnaireId);


        return flottes.stream()
            .map(this::convertirEnDTO)
            .toList();
    }


    // =========================================================
    // UC10 - L'administrateur peut voir toutes les flottes
    // =========================================================

    @Transactional(readOnly = true)
    public List<FlotteDTO> getAllFlottes() {

        return flotteRepository
            .findAll()
            .stream()
            .map(this::convertirEnDTO)
            .toList();
    }


    // =========================================================
    // UC11 - Récupérer le détail d'une flotte
    // =========================================================

    @Transactional(readOnly = true)
    public FlotteDetailDTO getFlotteById(
            Long flotteId,
            Long utilisateurId) {


        // Vérifier que la flotte existe
        Flotte flotte = flotteRepository
            .findById(flotteId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Flotte introuvable"
                )
            );


        // Vérifier que l'utilisateur existe
        User utilisateur = userRepository
            .findById(utilisateurId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Utilisateur introuvable"
                )
            );


        /*
         * Un administrateur peut consulter toutes les flottes.
         *
         * Un gestionnaire ne peut consulter que ses propres flottes.
         */
        if (utilisateur.getRole() != Role.ADMINISTRATEUR) {

            if (!flotte.getGestionnaire()
                       .getId()
                       .equals(utilisateurId)) {

                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Vous n'êtes pas autorisé à consulter cette flotte"
                );
            }
        }


        // Récupérer tous les véhicules de la flotte
        List<Vehicule> vehicules =
            vehiculeRepository.findByFlotteId(flotteId);


        // Transformer les Vehicule en VehiculeDTO
        List<VehiculeDTO> vehiculesDTO =
            vehicules.stream()
                .map(this::convertirVehiculeEnDTO)
                .toList();


        // Compter les véhicules actifs de la flotte
        long nombreActifs =
            vehiculeRepository
                .countByFlotteIdAndActifTrue(flotteId);


        // Construction du DTO détaillé
        FlotteDetailDTO dto = new FlotteDetailDTO();

        dto.setId(flotte.getId());
        dto.setNom(flotte.getNom());

        dto.setCentreLatitude(
            flotte.getCentreLatitude()
        );

        dto.setCentreLongitude(
            flotte.getCentreLongitude()
        );

        dto.setRayonMetres(
            flotte.getRayonMetres()
        );

        dto.setGestionnaireId(
            flotte.getGestionnaire().getId()
        );

        dto.setGestionnairePrenom(
            flotte.getGestionnaire().getPrenom()
        );

        dto.setGestionnaireNom(
            flotte.getGestionnaire().getNom()
        );

        dto.setVehicules(vehiculesDTO);

        dto.setNombreVehiculesActifs(
            nombreActifs
        );


        return dto;
    }


    // =========================================================
    // Modifier le nom et la zone d'une flotte (gestionnaire propriétaire)
    // =========================================================

    @Transactional
    public FlotteDTO modifierFlotte(
            Long flotteId,
            UpdateFlotteDTO dto,
            User utilisateur) {

        Flotte flotte = trouverFlotte(flotteId);
        verifierProprietaire(flotte, utilisateur);

        if (dto == null || dto.nom() == null || dto.nom().isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Une flotte doit obligatoirement avoir un nom"
            );
        }

        String nom = dto.nom().trim();
        validerZone(dto.centreLatitude(), dto.centreLongitude(), dto.rayonMetres());

        if (flotteRepository.existsByNomAndGestionnaireIdAndIdNot(
                nom, utilisateur.getId(), flotteId)) {

            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Une flotte avec ce nom existe déjà"
            );
        }

        flotte.setNom(nom);
        flotte.setCentreLatitude(dto.centreLatitude());
        flotte.setCentreLongitude(dto.centreLongitude());
        flotte.setRayonMetres(dto.rayonMetres());

        return convertirEnDTO(flotteRepository.save(flotte));
    }


    // =========================================================
    // Supprimer une flotte (gestionnaire propriétaire)
    // Ses véhicules et leurs alertes sont supprimés ; les comptes
    // conducteurs sont conservés et simplement dissociés.
    // =========================================================

    @Transactional
    public void supprimerFlotte(
            Long flotteId,
            User utilisateur) {

        Flotte flotte = trouverFlotte(flotteId);
        verifierProprietaire(flotte, utilisateur);

        // Même verrou que PositionService : aucune alerte ne peut être créée
        // sur ces véhicules pendant la suppression.
        List<Vehicule> vehicules =
            vehiculeRepository.findVehiculesByFlotteIdOrderById(flotteId);

        for (Vehicule vehicule : vehicules) {
            vehicule.setConducteur(null);
            vehicule.setActif(false);
        }

        alerteRepository.supprimerParFlotte(flotteId);

        // Les véhicules suivent la flotte (cascade ALL de Flotte.vehicules).
        flotteRepository.delete(flotte);
    }


    // =========================================================
    // Règles communes
    // =========================================================

    private Flotte trouverFlotte(Long flotteId) {
        return flotteRepository
            .findById(flotteId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Flotte introuvable"
                )
            );
    }

    // L'administrateur consulte les flottes mais ne les modifie pas.
    private void verifierProprietaire(Flotte flotte, User utilisateur) {
        if (utilisateur.getRole() != Role.GESTIONNAIRE
                || flotte.getGestionnaire() == null
                || !flotte.getGestionnaire().getId().equals(utilisateur.getId())) {

            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Seul le gestionnaire de cette flotte peut la modifier ou la supprimer"
            );
        }
    }

    // Zone facultative : les trois valeurs, ou aucune.
    static void validerZone(Double latitude, Double longitude, Double rayonMetres) {
        boolean aucune = latitude == null && longitude == null && rayonMetres == null;
        if (aucune) {
            return;
        }

        if (latitude == null || longitude == null || rayonMetres == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La zone doit avoir une latitude, une longitude et un rayon, ou aucun des trois"
            );
        }

        if (!Double.isFinite(latitude) || latitude < -90 || latitude > 90) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La latitude du centre doit être comprise entre -90 et 90"
            );
        }

        if (!Double.isFinite(longitude) || longitude < -180 || longitude > 180) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "La longitude du centre doit être comprise entre -180 et 180"
            );
        }

        if (!Double.isFinite(rayonMetres) || rayonMetres <= 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Le rayon de la zone doit être supérieur à 0 mètre"
            );
        }
    }


    // =========================================================
    // Conversion Flotte -> FlotteDTO
    // =========================================================

    private FlotteDTO convertirEnDTO(Flotte flotte) {

        FlotteDTO dto = new FlotteDTO();

        dto.setId(flotte.getId());
        dto.setNom(flotte.getNom());

        dto.setCentreLatitude(
            flotte.getCentreLatitude()
        );

        dto.setCentreLongitude(
            flotte.getCentreLongitude()
        );

        dto.setRayonMetres(
            flotte.getRayonMetres()
        );


        if (flotte.getGestionnaire() != null) {

            dto.setGestionnaireId(
                flotte.getGestionnaire().getId()
            );

            dto.setGestionnairePrenom(
                flotte.getGestionnaire().getPrenom()
            );

            dto.setGestionnaireNom(
                flotte.getGestionnaire().getNom()
            );
        }

        dto.setNombreVehicules(
            vehiculeRepository.countByFlotteId(flotte.getId())
        );

        dto.setNombreVehiculesActifs(
            vehiculeRepository.countByFlotteIdAndActifTrue(flotte.getId())
        );


        return dto;
    }


    // =========================================================
    // Conversion Vehicule -> VehiculeDTO
    // =========================================================

    private VehiculeDTO convertirVehiculeEnDTO(
            Vehicule vehicule) {

        VehiculeDTO dto = new VehiculeDTO();

        dto.setId(
            vehicule.getId()
        );

        dto.setImmatriculation(
            vehicule.getImmatriculation()
        );

        dto.setType(
            vehicule.getType()
        );

        dto.setActif(
            vehicule.getActif()
        );

        if (vehicule.getConducteur() != null) {

            dto.setConducteurId(
                vehicule.getConducteur().getId()
            );

            dto.setConducteurPrenom(
                vehicule.getConducteur().getPrenom()
            );

            dto.setConducteurNom(
                vehicule.getConducteur().getNom()
            );
        }


        return dto;
    }
}
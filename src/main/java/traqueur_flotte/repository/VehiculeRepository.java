package traqueur_flotte.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import traqueur_flotte.model.Vehicule;

public interface VehiculeRepository extends JpaRepository<Vehicule, Long> {

    List<Vehicule> findByFlotteId(Long flotteId);

    Optional<Vehicule> findByConducteurId(Long conducteurId);

    long countByFlotteIdAndActifTrue(Long flotteId);

    long countByFlotteId(Long flotteId);

    // Véhicules animés par le simulateur (voir GET /api/simulateur/vehicules).
    @Query("select v from Vehicule v join fetch v.flotte f"
            + " where v.actif = true and v.conducteur is not null"
            + " and f.centreLatitude is not null and f.centreLongitude is not null"
            + " and f.rayonMetres is not null order by v.id")
    List<Vehicule> findVehiculesSimulables();

    boolean existsByImmatriculation(String immatriculation);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Vehicule> findVehiculeById(Long id);

    // Verrouille les véhicules d'une flotte (même verrou que PositionService) avant leur suppression.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<Vehicule> findVehiculesByFlotteIdOrderById(Long flotteId);
}
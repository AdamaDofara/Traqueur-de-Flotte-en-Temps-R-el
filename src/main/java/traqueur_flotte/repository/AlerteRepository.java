package traqueur_flotte.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import traqueur_flotte.model.Alerte;

public interface AlerteRepository extends JpaRepository<Alerte, Long> {

    // Suppressions en masse, à appeler dans une transaction, avant de supprimer
    // le véhicule, la flotte ou le compte gestionnaire (clé étrangère alerte → véhicule).

    @Modifying(flushAutomatically = true)
    @Query("delete from Alerte a where a.vehicule.id = :vehiculeId")
    int supprimerParVehicule(@Param("vehiculeId") Long vehiculeId);

    @Modifying(flushAutomatically = true)
    @Query("delete from Alerte a where a.vehicule.id in "
            + "(select v.id from Vehicule v where v.flotte.id = :flotteId)")
    int supprimerParFlotte(@Param("flotteId") Long flotteId);

    @Modifying(flushAutomatically = true)
    @Query("delete from Alerte a where a.vehicule.id in "
            + "(select v.id from Vehicule v where v.flotte.gestionnaire.id = :gestionnaireId)")
    int supprimerParGestionnaire(@Param("gestionnaireId") Long gestionnaireId);

    List<Alerte> findByVehiculeId(Long vehiculeId);

    Optional<Alerte> findFirstByVehiculeIdAndHorodatageEntreeIsNullOrderByIdDesc(
            Long vehiculeId
    );

    // Listes renvoyées en AlerteResponseDTO : véhicule, flotte, gestionnaire et conducteur
    // sont chargés avec l'alerte (une seule requête).
    @EntityGraph(attributePaths = {"vehicule", "vehicule.flotte", "vehicule.flotte.gestionnaire", "conducteur"})
    List<Alerte> findByVehicule_Flotte_IdOrderByHorodatageSortieDescIdDesc(
            Long flotteId
    );

    @EntityGraph(attributePaths = {"vehicule", "vehicule.flotte", "vehicule.flotte.gestionnaire", "conducteur"})
    List<Alerte> findByConducteur_IdOrderByHorodatageSortieDescIdDesc(
            Long conducteurId
    );

    @EntityGraph(attributePaths = {"vehicule", "vehicule.flotte", "vehicule.flotte.gestionnaire", "conducteur"})
    List<Alerte> findByVehicule_IdOrderByHorodatageSortieDescIdDesc(Long vehiculeId);

    @EntityGraph(attributePaths = {"vehicule", "vehicule.flotte", "vehicule.flotte.gestionnaire", "conducteur"})
    List<Alerte> findAllByOrderByHorodatageSortieDescIdDesc();
}
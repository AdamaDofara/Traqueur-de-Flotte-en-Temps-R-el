package traqueur_flotte.DTO;

import traqueur_flotte.model.TypeVehicule;

// Véhicule du conducteur connecté, avec la zone de sa flotte et sa dernière position.
// La zone et la position valent null tant qu'elles ne sont pas connues.
public record ConducteurVehiculeDTO(
        Long id,
        String immatriculation,
        TypeVehicule type,
        Boolean actif,
        Long flotteId,
        String flotteNom,
        Double centreLatitude,
        Double centreLongitude,
        Double rayonMetres,
        Double derniereLatitude,
        Double derniereLongitude,
        String dernierePositionRecueA
) {
}

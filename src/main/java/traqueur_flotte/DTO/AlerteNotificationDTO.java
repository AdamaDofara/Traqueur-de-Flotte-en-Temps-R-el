package traqueur_flotte.DTO;

public record AlerteNotificationDTO(
        Long alerteId,
        Long flotteId,
        Long vehiculeId,
        String immatriculation,
        Type type,
        double latitude,
        double longitude,
        String horodatage,
        String titre,
        String message
) {
    // Le service de zone prépare les données de l'événement.
    // Le texte est ajouté ensuite, selon le destinataire.
    public AlerteNotificationDTO(
            Long alerteId,
            Long flotteId,
            Long vehiculeId,
            String immatriculation,
            Type type,
            double latitude,
            double longitude,
            String horodatage
    ) {
        this(alerteId, flotteId, vehiculeId, immatriculation, type,
                latitude, longitude, horodatage, null, null);
    }

    // Crée une version prête à afficher en conservant les données de l'alerte.
    public AlerteNotificationDTO avecTexte(String titre, String message) {
        return new AlerteNotificationDTO(
                alerteId, flotteId, vehiculeId, immatriculation, type,
                latitude, longitude, horodatage, titre, message
        );
    }

    public enum Type {
        OUVERTE,
        RAPPEL,
        CLOTUREE
    }
}
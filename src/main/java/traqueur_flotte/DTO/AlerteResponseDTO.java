package traqueur_flotte.DTO;

import java.time.Instant;

/**
 * Alerte de sortie de zone. Les horodatages sont des Instant (ISO 8601 en UTC, suffixe « Z »).
 * L'entité Alerte les stocke en LocalDateTime UTC : la conversion se fait dans AlerteService.
 */

public record AlerteResponseDTO(
        Long id,
        Long vehiculeId,
        Instant horodatageSortie,
        Double latitudeSortie,
        Double longitudeSortie,
        Instant horodatageEntree,
        Double latitudeEntree,
        Double longitudeEntree
) {
}
package traqueur_flotte.security;

import java.util.Arrays;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.model.Role;
import traqueur_flotte.model.User;
import traqueur_flotte.repository.UserRepository;

/**
 * Utilisateur à l'origine de la requête, lu depuis le JWT (sub = identifiant du compte).
 * Le compte est relu en base : un compte supprimé ou désactivé perd l'accès immédiatement,
 * sans attendre l'expiration du jeton.
 */
@Component
public class UtilisateurConnecte {

    private final UserRepository userRepository;

    public UtilisateurConnecte(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** 401 sans jeton ou si son identifiant est invalide ; 403 si le compte est introuvable ou désactivé. */
    public User exiger(Jwt jwt) {
        if (jwt == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentification requise.");
        }

        Long id;
        try {
            id = Long.valueOf(jwt.getSubject());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Identifiant JWT invalide.");
        }

        return userRepository.findById(id)
                .filter(User::isActif)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "Compte inaccessible."
                ));
    }

    /** Comme exiger, avec en plus un 403 si le rôle du compte n'est pas l'un de ceux attendus. */
    public User exigerRole(Jwt jwt, Role... roles) {
        User utilisateur = exiger(jwt);
        if (!Arrays.asList(roles).contains(utilisateur.getRole())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Action non autorisée pour votre rôle."
            );
        }
        return utilisateur;
    }

    /**
     * Paramètre d'URL historique (gestionnaireId, utilisateurId) devenu facultatif :
     * s'il est fourni, il doit désigner le compte connecté (403 sinon).
     */
    public void verifierParametre(Long valeur, User utilisateur, String nom) {
        if (valeur != null && !valeur.equals(utilisateur.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Le paramètre « " + nom + " » doit désigner le compte connecté."
            );
        }
    }
}

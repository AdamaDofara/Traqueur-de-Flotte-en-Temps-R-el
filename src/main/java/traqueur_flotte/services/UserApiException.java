package traqueur_flotte.services;

import org.springframework.http.HttpStatus;

public class UserApiException extends RuntimeException {

    private final HttpStatus status;
    /** Champ du corps en cause (renvoyé dans « champ »), ou null. */
    private final String champ;

    public UserApiException(HttpStatus status, String message) {
        this(status, message, null);
    }

    public UserApiException(HttpStatus status, String message, String champ) {
        super(message);
        this.status = status;
        this.champ = champ;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getChamp() {
        return champ;
    }
}

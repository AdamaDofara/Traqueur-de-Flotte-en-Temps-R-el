package traqueur_flotte.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import traqueur_flotte.DTO.ApiErrorResponse;

/**
 * Renvoie toutes les erreurs métier au même format que /api/users : { "erreur": "message lisible" }.
 * Sans ce gestionnaire, Spring renvoie un corps par défaut sans le message de la ResponseStatusException.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiErrorResponse> handleResponseStatus(ResponseStatusException exception) {
        String message = exception.getReason();
        if (message == null || message.isBlank()) {
            HttpStatus statut = HttpStatus.resolve(exception.getStatusCode().value());
            message = statut != null ? statut.getReasonPhrase() : "Erreur.";
        }
        return ResponseEntity.status(exception.getStatusCode()).body(new ApiErrorResponse(message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleCorpsIllisible() {
        return ResponseEntity.badRequest()
                .body(new ApiErrorResponse("Corps de requête invalide ou mal formé."));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleParametreInvalide(MethodArgumentTypeMismatchException exception) {
        return ResponseEntity.badRequest()
                .body(new ApiErrorResponse("Paramètre « " + exception.getName() + " » invalide."));
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiErrorResponse> handleParametreManquant(MissingServletRequestParameterException exception) {
        return ResponseEntity.badRequest()
                .body(new ApiErrorResponse("Paramètre « " + exception.getParameterName() + " » obligatoire."));
    }
}

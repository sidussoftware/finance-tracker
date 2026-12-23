package io.github.sidussoftware.financetracker.config;

import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

  /** Unique index → what to tell the user. */
  private static final Map<String, String> NAME_TAKEN =
      Map.of(
          "uq_positions_name", "Esiste già una posizione con questo nome.",
          "uq_categories_type_name", "Esiste già una categoria con questo nome.",
          "uq_tags_name", "Esiste già un'etichetta con questo nome.");

  @ExceptionHandler(AuthenticationException.class)
  ProblemDetail authenticationFailed() {
    return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Bad credentials");
  }

  @ExceptionHandler(NotFoundException.class)
  ProblemDetail notFound() {
    return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Non trovato.");
  }

  @ExceptionHandler(ConflictException.class)
  ProblemDetail conflict(ConflictException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
  }

  /** Only the database checks for a taken name: it also catches two saves at the same time. */
  @ExceptionHandler(DataIntegrityViolationException.class)
  ProblemDetail nameTaken(DataIntegrityViolationException e) {
    return NAME_TAKEN.entrySet().stream()
        .filter(index -> String.valueOf(e.getMessage()).contains(index.getKey()))
        .findFirst()
        .map(index -> ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, index.getValue()))
        .orElseThrow(() -> e);
  }

  @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
  ProblemDetail staleVersion() {
    return ProblemDetail.forStatusAndDetail(
        HttpStatus.CONFLICT, "Il dato è stato modificato nel frattempo: ricarica la pagina.");
  }

  @ExceptionHandler(BadRequestException.class)
  ProblemDetail badRequest(BadRequestException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
  }

  /** An unknown {@code sort} field: the queries of the repositories are checked at startup. */
  @ExceptionHandler(PropertyReferenceException.class)
  ProblemDetail unknownSort() {
    return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Ordinamento non valido.");
  }

  /**
   * A {@code page} whose first row is beyond an int; any other misuse is our bug and stays a 500.
   */
  @ExceptionHandler(InvalidDataAccessApiUsageException.class)
  ProblemDetail pageTooFar(InvalidDataAccessApiUsageException e) {
    if (!String.valueOf(e.getMessage()).startsWith("Page offset exceeds")) {
      throw e;
    }
    return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Pagina non valida.");
  }

  @ExceptionHandler(FieldErrorsException.class)
  ProblemDetail fieldErrors(FieldErrorsException e) {
    var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Validation failed");
    problem.setProperty(
        "errors",
        e.errors().stream()
            .map(error -> Map.of("field", error.field(), "message", error.message()))
            .toList());
    return problem;
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    var problem = ProblemDetail.forStatusAndDetail(status, "Validation failed");
    List<Map<String, String>> errors =
        ex.getBindingResult().getFieldErrors().stream()
            .map(e ->
                Map.of("field", e.getField(), "message", String.valueOf(e.getDefaultMessage())))
            .toList();
    problem.setProperty("errors", errors);
    return handleExceptionInternal(ex, problem, headers, status, request);
  }
}

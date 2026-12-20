package io.github.sidussoftware.financetracker.config;

import java.util.List;

/** 400 with field errors, in the same shape as Bean Validation errors. */
public class FieldErrorsException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  private final transient List<FieldError> errors;

  public FieldErrorsException(List<FieldError> errors) {
    super("Validation failed");
    this.errors = List.copyOf(errors);
  }

  public FieldErrorsException(String field, String message) {
    this(List.of(new FieldError(field, message)));
  }

  public List<FieldError> errors() {
    return errors;
  }

  public record FieldError(String field, String message) {}
}

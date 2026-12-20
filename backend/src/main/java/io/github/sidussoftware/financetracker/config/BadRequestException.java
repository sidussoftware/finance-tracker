package io.github.sidussoftware.financetracker.config;

/** 400 about the request as a whole (not one field); {@code detail} is shown to the user. */
public class BadRequestException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  public BadRequestException(String detail) {
    super(detail);
  }
}

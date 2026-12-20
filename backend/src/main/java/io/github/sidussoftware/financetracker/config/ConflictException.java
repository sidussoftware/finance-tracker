package io.github.sidussoftware.financetracker.config;

/** 409: the request conflicts with the current state; {@code detail} is shown to the user. */
public class ConflictException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  public ConflictException(String detail) {
    super(detail);
  }
}

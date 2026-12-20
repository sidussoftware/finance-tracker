package io.github.sidussoftware.financetracker.rates;

/** The ECB answered with something that is not a well-formed rates file. */
class EcbFormatException extends RuntimeException {

  private static final long serialVersionUID = 1L;

  EcbFormatException(String message) {
    super(message);
  }

  EcbFormatException(String message, Throwable cause) {
    super(message, cause);
  }
}

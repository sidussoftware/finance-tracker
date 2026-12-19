package io.github.sidussoftware.financetracker.config;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

class AppPropertiesTest {

  @Test
  void blankPasswordHashIsRejected() {
    var properties =
        new AppProperties(
            "http://localhost", "http://localhost", new AppProperties.Owner("owner", " "));

    var violations = Validation.buildDefaultValidatorFactory().getValidator().validate(properties);

    assertThat(violations)
        .extracting(v -> v.getPropertyPath().toString())
        .containsExactly("owner.passwordHash");
  }
}

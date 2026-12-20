package io.github.sidussoftware.financetracker.config;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.Validation;
import java.util.List;
import org.junit.jupiter.api.Test;

class AppPropertiesTest {

  private static final String HASH = "$2y$10$ssOwCbkEwjofrMNexEMBZ.Xu1/W2DtOQE.oXUpU8s0DXrp45Xvfne";

  private static List<String> invalidProperties(String passwordHash) {
    var properties =
        new AppProperties(
            "http://localhost",
            "http://localhost",
            new AppProperties.Owner("owner", passwordHash),
            new AppProperties.Ecb(false, "http://ecb.test"));
    return Validation.buildDefaultValidatorFactory().getValidator().validate(properties).stream()
        .map(v -> v.getPropertyPath().toString())
        .distinct()
        .toList();
  }

  @Test
  void blankPasswordHashIsRejected() {
    assertThat(invalidProperties(" ")).containsExactly("owner.passwordHash");
  }

  @Test
  void hashTruncatedByUnquotedDollarIsRejected() {
    assertThat(invalidProperties("{bcrypt}$2y$10")).containsExactly("owner.passwordHash");
  }

  @Test
  void hashWithoutPrefixIsRejected() {
    assertThat(invalidProperties(HASH)).containsExactly("owner.passwordHash");
  }

  @Test
  void validHashIsAccepted() {
    assertThat(invalidProperties("{bcrypt}" + HASH)).isEmpty();
  }
}

package io.github.sidussoftware.financetracker.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("app")
public record AppProperties(
    @NotBlank String baseUrl,
    @NotBlank String frontendOrigin,
    @Valid @NotNull Owner owner,
    @Valid @NotNull Ecb ecb) {

  /** The single account that can log in (spec: one owner, no users table). */
  public record Owner(
      @NotBlank String username,
      // Fails startup on a hash Compose truncated at an unquoted $ or one without the prefix.
      @NotBlank
          @Pattern(
              regexp = "\\{bcrypt\\}\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}",
              message = "must be {bcrypt} plus a bcrypt hash (on the server, in single quotes)")
          String passwordHash) {}

  /** ECB reference rates download; off in tests, which never touch the network. */
  public record Ecb(boolean enabled, @NotBlank String baseUrl) {}
}

package io.github.sidussoftware.financetracker.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("app")
public record AppProperties(
    @NotBlank String baseUrl, @NotBlank String frontendOrigin, @Valid @NotNull Owner owner) {

  /** The single account that can log in (spec: one owner, no users table). */
  public record Owner(@NotBlank String username, @NotBlank String passwordHash) {}
}

package io.github.sidussoftware.financetracker.networth.dto;

import io.github.sidussoftware.financetracker.networth.PositionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** The currency is checked by the service, and only when it changes. */
public record UpdatePositionRequest(
    @NotBlank(message = "Inserisci un nome.")
        @Size(max = 100, message = "Al massimo 100 caratteri.")
        String name,
    @NotNull(message = "Scegli un tipo.") PositionType type,
    @NotBlank(message = "Scegli una valuta.") String currency,
    boolean archived,
    @NotNull Long version) {}

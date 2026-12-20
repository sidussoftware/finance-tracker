package io.github.sidussoftware.financetracker.networth.dto;

import io.github.sidussoftware.financetracker.networth.PositionType;
import io.github.sidussoftware.financetracker.rates.AllowedCurrency;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreatePositionRequest(
    @NotBlank(message = "Inserisci un nome.")
        @Size(max = 100, message = "Al massimo 100 caratteri.")
        String name,
    @NotNull(message = "Scegli un tipo.") PositionType type,
    @NotBlank(message = "Scegli una valuta.") @AllowedCurrency String currency) {}

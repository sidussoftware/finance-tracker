package io.github.sidussoftware.financetracker.transactions.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TagRequest(
    @NotBlank(message = "Inserisci un nome.") @Size(max = 50, message = "Al massimo 50 caratteri.")
        String name) {}

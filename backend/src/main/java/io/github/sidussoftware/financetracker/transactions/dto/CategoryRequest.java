package io.github.sidussoftware.financetracker.transactions.dto;

import io.github.sidussoftware.financetracker.transactions.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
    @NotBlank(message = "Inserisci un nome.") @Size(max = 50, message = "Al massimo 50 caratteri.")
        String name,
    @NotNull(message = "Scegli un tipo.") TransactionType type) {}

package io.github.sidussoftware.financetracker.transactions.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * The rules that need the stored data are in the service. {@code tags} are names: the unknown ones
 * are created. {@code version} is only for updates.
 */
public record TransactionRequest(
    @NotNull(message = "Inserisci una data.") LocalDate bookingDate,
    @NotNull(message = "Inserisci un importo.")
        @Positive(message = "Deve essere maggiore di zero.")
        @Digits(integer = 15, fraction = 4, message = "Troppe cifre.")
        BigDecimal amount,
    @NotBlank(message = "Scegli una valuta.") String currency,
    @NotNull(message = "Scegli una categoria.") UUID categoryId,
    @Size(max = 20, message = "Al massimo 20 etichette.") List<String> tags,
    @Size(max = 500, message = "Al massimo 500 caratteri.") String note,
    Long version) {

  public TransactionRequest {
    tags = tags == null ? List.of() : tags;
  }
}

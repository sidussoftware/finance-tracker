package io.github.sidussoftware.financetracker.transactions.dto;

import io.github.sidussoftware.financetracker.transactions.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record TransactionResponse(
    UUID id,
    LocalDate bookingDate,
    TransactionType type,
    BigDecimal amount,
    String currency,
    BigDecimal amountChf,
    Named category,
    List<Named> tags,
    String note,
    long version) {

  public record Named(UUID id, String name) {}
}

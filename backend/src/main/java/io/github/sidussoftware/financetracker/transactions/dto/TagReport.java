package io.github.sidussoftware.financetracker.transactions.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** Without a total: a transaction with two tags counts in both. */
public record TagReport(List<Row> tags) {

  public record Row(UUID id, String name, BigDecimal incomeChf, BigDecimal expenseChf) {}
}

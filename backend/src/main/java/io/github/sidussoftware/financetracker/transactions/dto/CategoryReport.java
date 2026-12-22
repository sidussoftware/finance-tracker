package io.github.sidussoftware.financetracker.transactions.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record CategoryReport(List<Row> categories, BigDecimal totalChf) {

  public record Row(UUID id, String name, BigDecimal totalChf) {}
}

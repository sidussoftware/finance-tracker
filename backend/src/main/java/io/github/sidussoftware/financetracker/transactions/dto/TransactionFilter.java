package io.github.sidussoftware.financetracker.transactions.dto;

import io.github.sidussoftware.financetracker.transactions.TransactionType;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.format.annotation.DateTimeFormat.ISO;

/** Query parameters, all optional; the dates are inclusive. */
public record TransactionFilter(
    @DateTimeFormat(iso = ISO.DATE) LocalDate from,
    @DateTimeFormat(iso = ISO.DATE) LocalDate to,
    TransactionType type,
    UUID categoryId,
    UUID tagId) {}

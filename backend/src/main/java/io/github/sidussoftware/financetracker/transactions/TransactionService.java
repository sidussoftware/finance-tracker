package io.github.sidussoftware.financetracker.transactions;

import io.github.sidussoftware.financetracker.config.BadRequestException;
import io.github.sidussoftware.financetracker.config.ConflictException;
import io.github.sidussoftware.financetracker.config.FieldErrorsException;
import io.github.sidussoftware.financetracker.config.FieldErrorsException.FieldError;
import io.github.sidussoftware.financetracker.config.NotFoundException;
import io.github.sidussoftware.financetracker.rates.ExchangeRateRepository;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionFilter;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionRequest;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionResponse;
import io.github.sidussoftware.financetracker.transactions.dto.TransactionResponse.Named;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TransactionService {

  /** The first year with ECB rates. */
  private static final LocalDate FIRST_DATE = LocalDate.of(1999, 1, 1);

  private final TransactionRepository transactions;
  private final CategoryRepository categories;
  private final TagService tags;
  private final ExchangeRateRepository rates;
  private final JdbcClient jdbc;
  private final Clock clock;

  TransactionService(
      TransactionRepository transactions,
      CategoryRepository categories,
      TagService tags,
      ExchangeRateRepository rates,
      JdbcClient jdbc,
      Clock clock) {
    this.transactions = transactions;
    this.categories = categories;
    this.tags = tags;
    this.rates = rates;
    this.jdbc = jdbc;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  Page<TransactionResponse> list(TransactionFilter filter, Pageable pageable) {
    // The id settles the order of equal dates, otherwise a row could show on two pages or on none.
    Pageable stable =
        PageRequest.of(
            pageable.getPageNumber(),
            pageable.getPageSize(),
            pageable.getSort().and(Sort.by(Sort.Direction.DESC, "id")));
    Page<Transaction> page = transactions.findAll(matching(filter), stable);
    Map<UUID, BigDecimal> chf = amountsChf(page.map(Transaction::getId).toList());
    return page.map(t -> toResponse(t, chf.get(t.getId())));
  }

  @Transactional(readOnly = true)
  TransactionResponse read(UUID id) {
    return toResponse(find(id));
  }

  @Transactional
  TransactionResponse create(TransactionRequest request) {
    return save(new Transaction(), request);
  }

  @Transactional
  TransactionResponse update(UUID id, TransactionRequest request) {
    Transaction transaction = find(id);
    if (request.version() == null) {
      throw new FieldErrorsException("version", "Manca la versione del movimento.");
    }
    if (request.version() != transaction.getVersion()) {
      throw new ConflictException(
          "Il movimento è stato modificato nel frattempo: ricarica la pagina.");
    }
    return save(transaction, request);
  }

  @Transactional
  void delete(UUID id) {
    transactions.delete(find(id));
  }

  private Transaction find(UUID id) {
    return transactions.findById(id).orElseThrow(NotFoundException::new);
  }

  /** All checks come before the first write, so a refused request creates no tag. */
  private TransactionResponse save(Transaction transaction, TransactionRequest request) {
    LocalDate today = LocalDate.now(clock);
    LocalDate date = request.bookingDate();
    String currency = request.currency();
    List<FieldError> errors = new ArrayList<>();
    if (date.isAfter(today)) {
      errors.add(new FieldError("bookingDate", "La data non può essere nel futuro."));
    } else if (date.isBefore(FIRST_DATE)) {
      errors.add(new FieldError("bookingDate", "Le date prima del 1999 non sono supportate."));
    } else if (!currency.equals(transaction.getCurrency())
        && !rates.allowedCurrencies(today).contains(currency)) {
      errors.add(new FieldError("currency", "Valuta non disponibile."));
    } else if (!rates.isConvertible(currency, date)) {
      errors.add(
          new FieldError(
              "currency",
              "Nessun cambio BCE per %s nei 14 giorni prima di questa data.".formatted(currency)));
    }
    Category category = categories.findById(request.categoryId()).orElse(null);
    if (category == null) {
      errors.add(new FieldError("categoryId", "Scegli una categoria."));
    }
    if (request.tags().stream()
        .anyMatch(name -> name == null || name.isBlank() || name.strip().length() > 50)) {
      errors.add(new FieldError("tags", "Da 1 a 50 caratteri."));
    }
    if (!errors.isEmpty()) {
      throw new FieldErrorsException(errors);
    }

    String note =
        request.note() == null || request.note().isBlank() ? null : request.note().strip();
    transaction.update(
        date,
        request.amount(),
        currency,
        category,
        tags.findOrCreate(request.tags().stream().map(String::strip).toList()),
        note);
    return toResponse(transactions.saveAndFlush(transaction));
  }

  private static Specification<Transaction> matching(TransactionFilter filter) {
    if (filter.from() != null && filter.to() != null && filter.from().isAfter(filter.to())) {
      throw new BadRequestException("Intervallo non valido.");
    }
    List<Specification<Transaction>> all = new ArrayList<>();
    if (filter.from() != null) {
      all.add((t, q, cb) -> cb.greaterThanOrEqualTo(t.get("bookingDate"), filter.from()));
    }
    if (filter.to() != null) {
      all.add((t, q, cb) -> cb.lessThanOrEqualTo(t.get("bookingDate"), filter.to()));
    }
    if (filter.type() != null) {
      all.add((t, q, cb) -> cb.equal(t.get("category").get("type"), filter.type()));
    }
    if (filter.categoryId() != null) {
      all.add((t, q, cb) -> cb.equal(t.get("category").get("id"), filter.categoryId()));
    }
    if (filter.tagId() != null) {
      all.add((t, q, cb) -> cb.equal(t.join("tags").get("id"), filter.tagId()));
    }
    return Specification.allOf(all);
  }

  /** Converted in the database, each at its own date (spec: conversion on read). */
  private Map<UUID, BigDecimal> amountsChf(List<UUID> ids) {
    Map<UUID, BigDecimal> amounts = new HashMap<>();
    if (!ids.isEmpty()) {
      jdbc.sql(
              """
              select id, round(to_chf(amount, currency, booking_date), 2) as chf
                from transactions where id in (:ids)
              """)
          .param("ids", ids)
          .query(rs -> {
            amounts.put(rs.getObject("id", UUID.class), rs.getBigDecimal("chf"));
          });
    }
    return amounts;
  }

  private TransactionResponse toResponse(Transaction t) {
    return toResponse(t, amountsChf(List.of(t.getId())).get(t.getId()));
  }

  private static TransactionResponse toResponse(Transaction t, BigDecimal chf) {
    // The column has 4 decimals: show the ones in use, at least 2.
    BigDecimal amount = t.getAmount().stripTrailingZeros();
    return new TransactionResponse(
        t.getId(),
        t.getBookingDate(),
        t.getCategory().getType(),
        amount.setScale(Math.max(2, amount.scale())),
        t.getCurrency(),
        chf,
        new Named(t.getCategory().getId(), t.getCategory().getName()),
        t.getTags().stream()
            .sorted((a, b) ->
                a.getName()
                    .toLowerCase(Locale.ROOT)
                    .compareTo(b.getName().toLowerCase(Locale.ROOT)))
            .map(tag -> new Named(tag.getId(), tag.getName()))
            .toList(),
        t.getNote(),
        t.getVersion());
  }
}

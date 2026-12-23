package io.github.sidussoftware.financetracker.networth;

import io.github.sidussoftware.financetracker.config.ConflictException;
import io.github.sidussoftware.financetracker.config.FieldErrorsException;
import io.github.sidussoftware.financetracker.config.NotFoundException;
import io.github.sidussoftware.financetracker.networth.dto.CreatePositionRequest;
import io.github.sidussoftware.financetracker.networth.dto.PositionResponse;
import io.github.sidussoftware.financetracker.networth.dto.UpdatePositionRequest;
import io.github.sidussoftware.financetracker.rates.ExchangeRateRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class PositionService {

  private final PositionRepository positions;
  private final ExchangeRateRepository rates;
  private final Clock clock;

  PositionService(PositionRepository positions, ExchangeRateRepository rates, Clock clock) {
    this.positions = positions;
    this.rates = rates;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  Page<PositionResponse> list(Pageable pageable) {
    Page<Position> page = positions.findAll(pageable);
    Set<UUID> withValues =
        page.isEmpty()
            ? Set.of()
            : new HashSet<>(positions.withValues(page.map(Position::getId).toList()));
    return page.map(p -> toResponse(p, withValues.contains(p.getId())));
  }

  @Transactional
  PositionResponse create(CreatePositionRequest request) {
    String name = request.name().strip();
    Position position = new Position(name, request.type(), request.currency());
    return toResponse(positions.saveAndFlush(position), false);
  }

  @Transactional
  PositionResponse update(UUID id, UpdatePositionRequest request) {
    Position position = positions.findById(id).orElseThrow(NotFoundException::new);
    if (request.version() != position.getVersion()) {
      throw new ConflictException(
          "La posizione è stata modificata nel frattempo: ricarica la pagina.");
    }
    String name = request.name().strip();
    boolean currencyChanged = !request.currency().equals(position.getCurrency());
    if (currencyChanged
        && !rates.allowedCurrencies(LocalDate.now(clock)).contains(request.currency())) {
      throw new FieldErrorsException("currency", "Valuta non disponibile.");
    }
    boolean hasValues = positions.hasValues(id);
    // Changing either would change the meaning of the stored months.
    if ((currencyChanged || request.type() != position.getType()) && hasValues) {
      throw new ConflictException(
          "Tipo e valuta non si possono cambiare: la posizione ha già dei valori.");
    }
    position.update(name, request.type(), request.currency(), request.archived());
    return toResponse(positions.saveAndFlush(position), hasValues);
  }

  @Transactional
  void delete(UUID id) {
    Position position = positions.findById(id).orElseThrow(NotFoundException::new);
    if (positions.hasValues(id)) {
      throw new ConflictException("La posizione ha dei valori: archiviala invece di cancellarla.");
    }
    positions.delete(position);
  }

  private static PositionResponse toResponse(Position p, boolean hasValues) {
    return new PositionResponse(
        p.getId(),
        p.getName(),
        p.getType(),
        p.getType().entryMode(),
        p.getCurrency(),
        p.isArchived(),
        hasValues,
        p.getVersion());
  }
}

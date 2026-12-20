package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.chf;
import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.conversionDate;
import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.percent;
import static io.github.sidussoftware.financetracker.networth.NetWorthMonth.requireEditable;

import io.github.sidussoftware.financetracker.config.FieldErrorsException;
import io.github.sidussoftware.financetracker.config.FieldErrorsException.FieldError;
import io.github.sidussoftware.financetracker.networth.dto.MonthResponse;
import io.github.sidussoftware.financetracker.networth.dto.MonthRow;
import io.github.sidussoftware.financetracker.networth.dto.MonthValue;
import io.github.sidussoftware.financetracker.networth.dto.SaveMonthRequest;
import io.github.sidussoftware.financetracker.rates.ExchangeRateRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class MonthService {

  /** Integer and fraction digits of the position_values columns. */
  private static final int QUANTITY_INTEGER = 18;

  private static final int QUANTITY_FRACTION = 10;
  private static final int PRICE_INTEGER = 11;
  private static final int PRICE_FRACTION = 8;
  private static final int VALUE_INTEGER = 15;
  private static final int VALUE_FRACTION = 4;

  private static final Comparator<MonthRow> DISPLAY_ORDER =
      Comparator.comparing(MonthRow::type)
          .thenComparing(row -> row.name().toLowerCase(Locale.ROOT));

  private final JdbcClient jdbc;
  private final JdbcTemplate jdbcTemplate;
  private final PositionRepository positions;
  private final ExchangeRateRepository rates;
  private final Clock clock;

  MonthService(
      JdbcClient jdbc,
      JdbcTemplate jdbcTemplate,
      PositionRepository positions,
      ExchangeRateRepository rates,
      Clock clock) {
    this.jdbc = jdbc;
    this.jdbcTemplate = jdbcTemplate;
    this.positions = positions;
    this.rates = rates;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  MonthResponse read(YearMonth month) {
    LocalDate today = LocalDate.now(clock);
    requireEditable(month, today);
    if (!hasValues(month)) {
      return draft(month);
    }
    LocalDate conversionDate = conversionDate(month, today);
    Map<UUID, BigDecimal> previous = convertedValues(month.minusMonths(1), today);
    BigDecimal previousTotal =
        previous.isEmpty()
            ? null
            : previous.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);

    List<MonthRow> rows = new ArrayList<>();
    BigDecimal total = BigDecimal.ZERO;
    for (StoredRow stored : storedRows(month, conversionDate)) {
      BigDecimal previousChf = stored.valueChf() == null ? null : previous.get(stored.positionId());
      BigDecimal delta = previousChf == null ? null : stored.valueChf().subtract(previousChf);
      if (stored.valueChf() != null) {
        total = total.add(stored.valueChf());
      }
      rows.add(
          stored.toRow(
              chf(stored.valueChf()), chf(previousChf), chf(delta), percent(delta, previousChf)));
    }
    rows.sort(DISPLAY_ORDER);
    BigDecimal totalDelta = previousTotal == null ? null : total.subtract(previousTotal);
    return new MonthResponse(
        month,
        conversionDate,
        false,
        null,
        rows,
        chf(total),
        chf(previousTotal),
        chf(totalDelta),
        percent(totalDelta, previousTotal));
  }

  @Transactional
  MonthResponse save(YearMonth month, SaveMonthRequest request) {
    LocalDate today = LocalDate.now(clock);
    requireEditable(month, today);
    LocalDate conversionDate = conversionDate(month, today);
    List<MonthValue> values = request.values();

    Map<UUID, Position> known = new HashMap<>();
    positions
        .findAllById(values.stream().map(MonthValue::positionId).filter(Objects::nonNull).toList())
        .forEach(p -> known.put(p.getId(), p));

    List<FieldError> errors = new ArrayList<>();
    List<Object[]> rows = new ArrayList<>();
    Set<UUID> seen = new HashSet<>();
    for (int i = 0; i < values.size(); i++) {
      MonthValue v = values.get(i);
      String row = "values[" + i + "]";
      Position position = v.positionId() == null ? null : known.get(v.positionId());
      if (position == null) {
        errors.add(new FieldError(row + ".positionId", "Posizione inesistente."));
        continue;
      }
      if (!seen.add(position.getId())) {
        errors.add(new FieldError(row + ".positionId", "Posizione ripetuta."));
        continue;
      }
      int before = errors.size();
      BigDecimal value = checkedValue(position, v, row, errors);
      if (errors.size() == before
          && !"CHF".equals(position.getCurrency())
          && !rates.isConvertible(position.getCurrency(), conversionDate)) {
        errors.add(
            new FieldError(
                row,
                "Nessun cambio BCE per %s negli ultimi 14 giorni di questo mese."
                    .formatted(position.getCurrency())));
      }
      if (errors.size() == before) {
        rows.add(
            new Object[] {
              UuidVersion7Strategy.INSTANCE.generateUuid(null),
              position.getId(),
              month.atDay(1),
              v.quantity(),
              v.price(),
              value
            });
      }
    }
    if (!errors.isEmpty()) {
      throw new FieldErrorsException(errors);
    }

    jdbc.sql("delete from position_values where month = :month")
        .param("month", month.atDay(1))
        .update();
    if (!rows.isEmpty()) {
      jdbcTemplate.batchUpdate(
          """
          insert into position_values (id, position_id, month, quantity, price, value)
          values (?, ?, ?, ?, ?, ?)
          """,
          rows);
    }
    return read(month);
  }

  /** The value to store, or null after adding this row's errors. */
  private static BigDecimal checkedValue(
      Position position, MonthValue v, String row, List<FieldError> errors) {
    if (position.getType().entryMode() == EntryMode.QUANTITY_PRICE) {
      if (v.quantity() == null || v.price() == null) {
        if (v.quantity() == null) {
          errors.add(new FieldError(row + ".quantity", "Inserisci quantità e prezzo."));
        }
        if (v.price() == null) {
          errors.add(new FieldError(row + ".price", "Inserisci quantità e prezzo."));
        }
        return null;
      }
      boolean ok =
          checkNumber(v.quantity(), QUANTITY_INTEGER, QUANTITY_FRACTION, row + ".quantity", errors)
              & checkNumber(v.price(), PRICE_INTEGER, PRICE_FRACTION, row + ".price", errors);
      if (!ok) {
        return null;
      }
      // The same rounding as the table's CHECK: round(quantity * price, 4).
      BigDecimal value =
          v.quantity().multiply(v.price()).setScale(VALUE_FRACTION, RoundingMode.HALF_UP);
      return checkNumber(value, VALUE_INTEGER, VALUE_FRACTION, row + ".quantity", errors)
          ? value
          : null;
    }
    if (v.quantity() != null || v.price() != null) {
      errors.add(new FieldError(row + ".quantity", "Questa posizione si inserisce come totale."));
      return null;
    }
    if (v.value() == null) {
      errors.add(new FieldError(row + ".value", "Inserisci il valore."));
      return null;
    }
    return checkNumber(v.value(), VALUE_INTEGER, VALUE_FRACTION, row + ".value", errors)
        ? v.value()
        : null;
  }

  private static boolean checkNumber(
      BigDecimal number,
      int integerDigits,
      int fractionDigits,
      String field,
      List<FieldError> errors) {
    if (number.signum() < 0) {
      errors.add(new FieldError(field, "Non può essere negativo."));
      return false;
    }
    BigDecimal plain = number.stripTrailingZeros();
    int fraction = Math.max(plain.scale(), 0);
    int integer = plain.precision() - plain.scale();
    if (fraction > fractionDigits || integer > integerDigits) {
      errors.add(new FieldError(field, "Troppe cifre."));
      return false;
    }
    return true;
  }

  private boolean hasValues(YearMonth month) {
    return jdbc.sql("select exists (select 1 from position_values where month = :month)")
        .param("month", month.atDay(1))
        .query(Boolean.class)
        .single();
  }

  /** Non-archived positions, plus archived ones with a value; CHF at the conversion date. */
  private List<StoredRow> storedRows(YearMonth month, LocalDate conversionDate) {
    return jdbc.sql(
            """
            select p.id, p.name, p.type, p.currency, p.archived, v.quantity, v.price, v.value,
                   to_chf(v.value, p.currency, :conversionDate) as value_chf
              from positions p
              left join position_values v on v.position_id = p.id and v.month = :month
             where not p.archived or v.id is not null
            """)
        .param("month", month.atDay(1))
        .param("conversionDate", conversionDate)
        .query(MonthService::storedRow)
        .list();
  }

  /** CHF value per position in {@code month}, each month at its own conversion date. */
  private Map<UUID, BigDecimal> convertedValues(YearMonth month, LocalDate today) {
    Map<UUID, BigDecimal> converted = new HashMap<>();
    jdbc.sql(
            """
            select v.position_id, to_chf(v.value, p.currency, :conversionDate) as value_chf
              from position_values v join positions p on p.id = v.position_id
             where v.month = :month
            """)
        .param("month", month.atDay(1))
        .param("conversionDate", conversionDate(month, today))
        .query((rs, i) -> {
          converted.put(rs.getObject("position_id", UUID.class), rs.getBigDecimal("value_chf"));
          return null;
        })
        .list();
    return converted;
  }

  /** A month without values: the active positions with the values of the latest earlier month. */
  private MonthResponse draft(YearMonth month) {
    Optional<LocalDate> source =
        jdbc.sql("select max(month) from position_values where month < :month")
            .param("month", month.atDay(1))
            .query(LocalDate.class)
            .optional();
    List<MonthRow> rows =
        new ArrayList<>(
            jdbc
                .sql(
                    """
                    select p.id, p.name, p.type, p.currency, p.archived, v.quantity, v.price, v.value,
                           null::numeric as value_chf
                      from positions p
                      left join position_values v
                        on v.position_id = p.id and v.month = cast(:source as date)
                     where not p.archived
                    """)
                .param("source", source.orElse(null))
                .query(MonthService::storedRow)
                .list()
                .stream()
                .map(stored -> stored.toRow(null, null, null, null))
                .toList());
    rows.sort(DISPLAY_ORDER);
    return new MonthResponse(
        month,
        conversionDate(month, LocalDate.now(clock)),
        source.isPresent(),
        source.map(YearMonth::from).orElse(null),
        rows,
        null,
        null,
        null,
        null);
  }

  private static StoredRow storedRow(ResultSet rs, int rowNum) throws SQLException {
    return new StoredRow(
        rs.getObject("id", UUID.class),
        rs.getString("name"),
        PositionType.valueOf(rs.getString("type")),
        rs.getString("currency"),
        rs.getBoolean("archived"),
        rs.getBigDecimal("quantity"),
        rs.getBigDecimal("price"),
        rs.getBigDecimal("value"),
        rs.getBigDecimal("value_chf"));
  }

  private record StoredRow(
      UUID positionId,
      String name,
      PositionType type,
      String currency,
      boolean archived,
      BigDecimal quantity,
      BigDecimal price,
      BigDecimal value,
      BigDecimal valueChf) {

    MonthRow toRow(
        BigDecimal valueChf, BigDecimal previousChf, BigDecimal deltaChf, BigDecimal deltaPercent) {
      return new MonthRow(
          positionId,
          name,
          type,
          type.entryMode(),
          currency,
          archived,
          quantity,
          price,
          value,
          valueChf,
          previousChf,
          deltaChf,
          deltaPercent);
    }
  }
}

package io.github.sidussoftware.financetracker.rates;

import java.sql.Date;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.hibernate.id.uuid.UuidVersion7Strategy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ExchangeRateRepository {

  /** A rate older than this many days does not allow saving an amount in that currency. */
  static final int MAX_RATE_AGE_DAYS = 14;

  private static final int BATCH_SIZE = 1000;

  private final JdbcClient jdbc;
  private final JdbcTemplate jdbcTemplate;

  ExchangeRateRepository(JdbcClient jdbc, JdbcTemplate jdbcTemplate) {
    this.jdbc = jdbc;
    this.jdbcTemplate = jdbcTemplate;
  }

  /** Inserts the rates not stored yet; existing ones are never changed. Returns rows inserted. */
  int insertMissing(List<ExchangeRate> rates) {
    int[][] counts =
        jdbcTemplate.batchUpdate(
            """
            insert into exchange_rates (id, rate_date, currency, rate) values (?, ?, ?, ?)
            on conflict (currency, rate_date) do nothing
            """,
            rates,
            BATCH_SIZE,
            (ps, rate) -> {
              ps.setObject(1, UuidVersion7Strategy.INSTANCE.generateUuid(null));
              ps.setDate(2, Date.valueOf(rate.rateDate()));
              ps.setString(3, rate.currency());
              ps.setBigDecimal(4, rate.rate());
            });
    return Arrays.stream(counts).flatMapToInt(Arrays::stream).sum();
  }

  boolean hasRatesBefore(LocalDate date) {
    return jdbc.sql("select exists (select 1 from exchange_rates where rate_date < :date)")
        .param("date", date)
        .query(Boolean.class)
        .single();
  }

  Optional<LocalDate> latestRateDate() {
    return jdbc.sql("select max(rate_date) from exchange_rates").query(LocalDate.class).optional();
  }

  /** Currencies with at least one rate on or after {@code since}, sorted. */
  List<String> currenciesWithRateSince(LocalDate since) {
    return jdbc.sql(
            "select distinct currency from exchange_rates where rate_date >= :since order by currency")
        .param("since", since)
        .query(String.class)
        .list();
  }

  /**
   * Whether an amount in {@code currency} at {@code date} may be saved: it needs a rate of the
   * currency and of CHF dated within the {@value #MAX_RATE_AGE_DAYS} days up to {@code date}.
   */
  public boolean isConvertible(String currency, LocalDate date) {
    if ("CHF".equals(currency)) {
      return true;
    }
    return hasRecentRate("CHF", date) && ("EUR".equals(currency) || hasRecentRate(currency, date));
  }

  private boolean hasRecentRate(String currency, LocalDate date) {
    return jdbc.sql(
            """
            select exists (select 1 from exchange_rates
                           where currency = :currency and rate_date between :from and :date)
            """)
        .param("currency", currency)
        .param("from", date.minusDays(MAX_RATE_AGE_DAYS))
        .param("date", date)
        .query(Boolean.class)
        .single();
  }
}

package io.github.sidussoftware.financetracker.rates;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Test fixtures for other features' tests: the rates table holds exactly the given rates. */
public final class ExchangeRateTestData {

  private ExchangeRateTestData() {}

  /** 2026-11-02 and 2026-12-01, with other rates in each month. */
  public static void novemberAndDecember(JdbcClient jdbc) {
    LocalDate november = LocalDate.of(2026, 11, 2);
    LocalDate december = LocalDate.of(2026, 12, 1);
    replaceAll(
        jdbc,
        List.of(
            new ExchangeRate(november, "CHF", new BigDecimal("0.93")),
            new ExchangeRate(november, "USD", new BigDecimal("1.04")),
            new ExchangeRate(december, "CHF", new BigDecimal("0.95")),
            new ExchangeRate(december, "USD", new BigDecimal("1.00"))));
  }

  public static void replaceAll(JdbcClient jdbc, List<ExchangeRate> rates) {
    jdbc.sql("delete from exchange_rates").update();
    for (ExchangeRate rate : rates) {
      jdbc.sql(
              """
              insert into exchange_rates (id, rate_date, currency, rate)
              values (gen_random_uuid(), :date, :currency, :rate)
              """)
          .param("date", rate.rateDate())
          .param("currency", rate.currency())
          .param("rate", rate.rate())
          .update();
    }
  }
}

package io.github.sidussoftware.financetracker.rates;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Test fixtures for other features' tests: the rates table holds exactly the given rates. */
public final class ExchangeRateTestData {

  private ExchangeRateTestData() {}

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

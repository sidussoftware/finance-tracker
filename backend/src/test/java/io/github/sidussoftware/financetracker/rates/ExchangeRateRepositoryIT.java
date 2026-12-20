package io.github.sidussoftware.financetracker.rates;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class ExchangeRateRepositoryIT {

  private static final LocalDate FRI = LocalDate.of(2026, 12, 18);

  @Autowired ExchangeRateRepository repository;
  @Autowired JdbcClient jdbc;

  @BeforeEach
  void emptyTable() {
    jdbc.sql("delete from exchange_rates").update();
  }

  private void insert(LocalDate date, String currency, String rate) {
    repository.insertMissing(List.of(new ExchangeRate(date, currency, new BigDecimal(rate))));
  }

  private BigDecimal toChf(String amount, String currency, LocalDate date) {
    return jdbc.sql("select to_chf(:amount, :currency, :date)")
        .param("amount", new BigDecimal(amount))
        .param("currency", currency)
        .param("date", date)
        .query(BigDecimal.class)
        .single();
  }

  @Test
  void insertMissingIsIdempotent() {
    List<ExchangeRate> rates =
        List.of(
            new ExchangeRate(FRI, "CHF", new BigDecimal("0.9300")),
            new ExchangeRate(FRI, "USD", new BigDecimal("1.0400")));

    assertThat(repository.insertMissing(rates)).isEqualTo(2);
    assertThat(repository.insertMissing(rates)).isZero();
    assertThat(jdbc.sql("select count(*) from exchange_rates").query(Long.class).single())
        .isEqualTo(2);
  }

  @Test
  void convertsEurToChf() {
    insert(FRI, "CHF", "0.9300");

    assertThat(toChf("100", "EUR", FRI)).isEqualByComparingTo("93");
  }

  @Test
  void convertsUsdToChf() {
    insert(FRI, "CHF", "0.9300");
    insert(FRI, "USD", "1.0400");

    assertThat(toChf("104", "USD", FRI)).isEqualByComparingTo("93");
  }

  @Test
  void chfIsUnchanged() {
    assertThat(toChf("12.34", "CHF", FRI)).isEqualByComparingTo("12.34");
  }

  @Test
  void nullAmountIsNull() {
    // An empty month in a LEFT JOIN calls to_chf(NULL, NULL, NULL): no amount, not an error.
    assertThat(jdbc.sql("select to_chf(null, null, null)").query(BigDecimal.class).optional())
        .isEmpty();
  }

  @Test
  void weekendUsesPreviousRate() {
    insert(FRI, "CHF", "0.9300");
    insert(FRI, "USD", "1.0400");

    assertThat(toChf("104", "USD", LocalDate.of(2026, 12, 20)))
        .isEqualByComparingTo(toChf("104", "USD", FRI));
  }

  @Test
  void missingRateRaises() {
    insert(FRI, "CHF", "0.9300");

    assertThatThrownBy(() -> toChf("1", "USD", FRI))
        .isInstanceOf(DataAccessException.class)
        .hasMessageContaining("no USD rate");
  }

  @Test
  void isConvertibleWithin14Days() {
    LocalDate rateDay = LocalDate.of(2026, 12, 4);
    insert(rateDay, "CHF", "0.9300");
    insert(rateDay, "USD", "1.0400");

    assertThat(repository.isConvertible("USD", FRI)).isTrue();
    assertThat(repository.isConvertible("USD", LocalDate.of(2026, 12, 19))).isFalse();
  }

  @Test
  void isConvertibleNeedsChfRate() {
    assertThat(repository.isConvertible("CHF", FRI)).isTrue();

    insert(FRI, "USD", "1.0400");
    assertThat(repository.isConvertible("USD", FRI)).isFalse();
    assertThat(repository.isConvertible("EUR", FRI)).isFalse();

    insert(FRI, "CHF", "0.9300");
    assertThat(repository.isConvertible("EUR", FRI)).isTrue();
  }

  @Test
  void hasRatesBefore2000() {
    LocalDate y2k = LocalDate.of(2000, 1, 1);
    insert(FRI, "USD", "1.0400");
    assertThat(repository.hasRatesBefore(y2k)).isFalse();

    insert(LocalDate.of(1999, 1, 4), "USD", "1.1789");
    assertThat(repository.hasRatesBefore(y2k)).isTrue();
  }

  @Test
  void latestRateDateAndRecentCurrencies() {
    assertThat(repository.latestRateDate()).isEmpty();

    insert(LocalDate.of(2022, 3, 1), "RUB", "117.2900");
    insert(FRI, "USD", "1.0400");

    assertThat(repository.latestRateDate()).contains(FRI);
    assertThat(repository.currenciesWithRateSince(LocalDate.of(2026, 12, 4)))
        .containsExactly("USD");
  }
}

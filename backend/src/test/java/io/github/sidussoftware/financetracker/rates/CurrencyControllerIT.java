package io.github.sidussoftware.financetracker.rates;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class CurrencyControllerIT {

  private static final LocalDate TODAY = LocalDate.now(ZoneId.of("Europe/Zurich"));

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;
  @Autowired ExchangeRateRepository repository;

  @BeforeEach
  void emptyTable() {
    jdbc.sql("delete from exchange_rates").update();
  }

  private void insert(LocalDate date, String currency) {
    repository.insertMissing(List.of(new ExchangeRate(date, currency, BigDecimal.TWO)));
  }

  @Test
  void listsChfEurAndRecentCurrencies() throws Exception {
    insert(TODAY.minusDays(1), "USD");
    Cookie session = login(mvc);

    mvc.perform(get("/api/v1/currencies").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.currencies", contains("CHF", "EUR", "USD")))
        .andExpect(jsonPath("$.ratesAsOf").value(TODAY.minusDays(1).toString()));
  }

  @Test
  void discontinuedCurrencyIsNotListed() throws Exception {
    insert(TODAY.minusDays(400), "RUB");
    insert(TODAY.minusDays(1), "USD");
    insert(TODAY.minusDays(1), "CHF");
    Cookie session = login(mvc);

    mvc.perform(get("/api/v1/currencies").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.currencies", contains("CHF", "EUR", "USD")));
  }

  @Test
  void emptyTableListsChfAndEur() throws Exception {
    Cookie session = login(mvc);

    mvc.perform(get("/api/v1/currencies").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.currencies", contains("CHF", "EUR")))
        .andExpect(jsonPath("$.ratesAsOf").doesNotExist());
  }

  @Test
  void requiresLogin() throws Exception {
    mvc.perform(get("/api/v1/currencies")).andExpect(status().isUnauthorized());
  }
}

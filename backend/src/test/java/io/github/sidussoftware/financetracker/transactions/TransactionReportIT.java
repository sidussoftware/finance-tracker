package io.github.sidussoftware.financetracker.transactions;

import static io.github.sidussoftware.financetracker.transactions.TestApi.RIMBORSI;
import static io.github.sidussoftware.financetracker.transactions.TestApi.SPESA;
import static io.github.sidussoftware.financetracker.transactions.TestApi.STIPENDIO;
import static io.github.sidussoftware.financetracker.transactions.TestApi.VIAGGI;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import io.github.sidussoftware.financetracker.rates.ExchangeRate;
import io.github.sidussoftware.financetracker.rates.ExchangeRateTestData;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class TransactionReportIT {

  private static final String URL = "/transaction-reports";

  @TestBean Clock clock;

  static Clock clock() {
    return Clock.fixed(
        ZonedDateTime.of(2026, 12, 10, 9, 0, 0, 0, ZoneId.of("Europe/Zurich")).toInstant(),
        ZoneId.of("Europe/Zurich"));
  }

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private TestApi api;

  @BeforeEach
  void setUp() throws Exception {
    api = new TestApi(mvc, jdbc);
    ExchangeRateTestData.replaceAll(
        jdbc,
        List.of(
            rate("2026-11-02", "CHF", "0.93"),
            rate("2026-11-02", "USD", "1.04"),
            rate("2026-12-01", "CHF", "0.95"),
            rate("2026-12-01", "USD", "1.00")));
  }

  private static ExchangeRate rate(String date, String currency, String rate) {
    return new ExchangeRate(LocalDate.parse(date), currency, new BigDecimal(rate));
  }

  private void insertSample() throws Exception {
    String grecia = api.create("/tags", "{\"name\":\"Grecia\"}");
    String estate = api.create("/tags", "{\"name\":\"Estate\"}");
    api.create("/tags", "{\"name\":\"Mai usata\"}");
    api.insertTransaction(STIPENDIO, "2026-11-25", "5000", "CHF");
    api.insertTransaction(SPESA, "2026-11-02", "100", "EUR"); // 93 CHF
    api.insertTransaction(VIAGGI, "2026-11-03", "104", "USD", grecia); // 93 CHF
    api.insertTransaction(VIAGGI, "2026-12-01", "200", "EUR", grecia, estate); // 190 CHF
    api.insertTransaction(RIMBORSI, "2026-12-05", "50", "CHF", grecia);
  }

  @Test
  void monthly() throws Exception {
    insertSample();

    api.get(URL + "/monthly?year=2026")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.year").value(2026))
        .andExpect(jsonPath("$.months", hasSize(12)))
        .andExpect(jsonPath("$.months[0].month").value("2026-01"))
        .andExpect(jsonPath("$.months[0].incomeChf").value("0.00"))
        .andExpect(jsonPath("$.months[0].expenseChf").value("0.00"))
        .andExpect(jsonPath("$.months[0].balanceChf").value("0.00"))
        .andExpect(jsonPath("$.months[10].month").value("2026-11"))
        .andExpect(jsonPath("$.months[10].incomeChf").value("5000.00"))
        .andExpect(jsonPath("$.months[10].expenseChf").value("186.00"))
        .andExpect(jsonPath("$.months[10].balanceChf").value("4814.00"))
        .andExpect(jsonPath("$.months[11].incomeChf").value("50.00"))
        .andExpect(jsonPath("$.months[11].expenseChf").value("190.00"))
        .andExpect(jsonPath("$.months[11].balanceChf").value("-140.00"))
        .andExpect(jsonPath("$.incomeChf").value("5050.00"))
        .andExpect(jsonPath("$.expenseChf").value("376.00"))
        .andExpect(jsonPath("$.balanceChf").value("4674.00"));
    api.get(URL + "/monthly").andExpect(jsonPath("$.year").value(2026));
  }

  @Test
  void monthlyKeepsToTheYear() throws Exception {
    api.insertTransaction(SPESA, "2025-12-31", "1", "CHF");
    api.insertTransaction(SPESA, "2026-01-01", "2", "CHF");

    api.get(URL + "/monthly?year=2025")
        .andExpect(jsonPath("$.months[11].expenseChf").value("1.00"))
        .andExpect(jsonPath("$.expenseChf").value("1.00"));
    api.get(URL + "/monthly?year=2024")
        .andExpect(jsonPath("$.months[*].expenseChf", everyItem(is("0.00"))))
        .andExpect(jsonPath("$.balanceChf").value("0.00"));
    for (int year : List.of(1998, 2027)) {
      api.get(URL + "/monthly?year=" + year)
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.detail").value("Anno non valido."));
    }
  }

  @Test
  void byCategory() throws Exception {
    insertSample();

    api.get(URL + "/by-category?type=EXPENSE")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.categories[*].name", contains("Viaggi", "Spesa")))
        .andExpect(jsonPath("$.categories[*].totalChf", contains("283.00", "93.00")))
        .andExpect(jsonPath("$.categories[0].id").value(VIAGGI))
        .andExpect(jsonPath("$.totalChf").value("376.00"));
    // Equal totals: by name.
    api.get(URL + "/by-category?type=EXPENSE&to=2026-11-30")
        .andExpect(jsonPath("$.categories[*].name", contains("Spesa", "Viaggi")))
        .andExpect(jsonPath("$.totalChf").value("186.00"));
    api.get(URL + "/by-category?type=INCOME&from=2026-11-25&to=2026-11-25")
        .andExpect(jsonPath("$.categories[*].name", contains("Stipendio")))
        .andExpect(jsonPath("$.totalChf").value("5000.00"));
    api.get(URL + "/by-category?type=INCOME&to=2020-01-01")
        .andExpect(jsonPath("$.categories", empty()))
        .andExpect(jsonPath("$.totalChf").value("0.00"));
    api.get(URL + "/by-category").andExpect(status().isBadRequest());
  }

  @Test
  void byTag() throws Exception {
    insertSample();

    api.get(URL + "/by-tag")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.tags[*].name", contains("Grecia", "Estate")))
        .andExpect(jsonPath("$.tags[*].incomeChf", contains("50.00", "0.00")))
        .andExpect(jsonPath("$.tags[*].expenseChf", contains("283.00", "190.00")));
    // Equal expenses: by name.
    api.get(URL + "/by-tag?from=2026-12-01")
        .andExpect(jsonPath("$.tags[*].name", contains("Estate", "Grecia")))
        .andExpect(jsonPath("$.tags[*].expenseChf", contains("190.00", "190.00")));
  }

  @Test
  void rejectsAnInvertedPeriod() throws Exception {
    for (String report : List.of("/by-tag?", "/by-category?type=EXPENSE&")) {
      api.get(URL + report + "from=2026-12-01&to=2026-11-30")
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.detail").value("Intervallo non valido."));
    }
  }

  @Test
  void roundsTheSumNotTheRows() throws Exception {
    // 0.465 CHF each: rounded one by one they would make 0.94.
    api.insertTransaction(SPESA, "2026-11-02", "0.50", "EUR");
    api.insertTransaction(SPESA, "2026-11-02", "0.50", "EUR");

    api.get(URL + "/monthly?year=2026")
        .andExpect(jsonPath("$.months[10].expenseChf").value("0.93"))
        .andExpect(jsonPath("$.expenseChf").value("0.93"));
    api.get(URL + "/by-category?type=EXPENSE").andExpect(jsonPath("$.totalChf").value("0.93"));
  }

  @Test
  void requiresLogin() throws Exception {
    for (String report : List.of("/monthly", "/by-category?type=EXPENSE", "/by-tag")) {
      mvc.perform(get("/api/v1" + URL + report)).andExpect(status().isUnauthorized());
    }
  }
}

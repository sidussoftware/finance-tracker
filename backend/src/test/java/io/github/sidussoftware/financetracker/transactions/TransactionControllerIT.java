package io.github.sidussoftware.financetracker.transactions;

import static io.github.sidussoftware.financetracker.transactions.TestApi.RIMBORSI;
import static io.github.sidussoftware.financetracker.transactions.TestApi.SPESA;
import static io.github.sidussoftware.financetracker.transactions.TestApi.STIPENDIO;
import static io.github.sidussoftware.financetracker.transactions.TestApi.VIAGGI;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class TransactionControllerIT {

  private static final String URL = "/transactions";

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

  private static String json(String date, String amount, String currency, String categoryId) {
    return """
    {"bookingDate":"%s","amount":"%s","currency":"%s","categoryId":"%s"}\
    """
        .formatted(date, amount, currency, categoryId);
  }

  private static String withTags(String json, String tags) {
    return json.replace("}", ",\"tags\":" + tags + "}");
  }

  @ParameterizedTest
  @CsvSource({
    "2026-11-02, 100, EUR, 93.00",
    "2026-11-03, 104, USD, 93.00", // no rate that day: the one of the day before
    "2026-12-01, 100, EUR, 95.00",
    "2026-11-20, 12.50, CHF, 12.50", // CHF needs no rate
    "2026-12-10, 0.01, CHF, 0.01", // today
    "1999-01-01, 5, CHF, 5.00",
  })
  void convertsAtTheBookingDate(String date, String amount, String currency, String chf)
      throws Exception {
    String id = api.create(URL, json(date, amount, currency, SPESA));

    api.get(URL + "/" + id)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.bookingDate").value(date))
        .andExpect(jsonPath("$.currency").value(currency))
        .andExpect(jsonPath("$.amount").value(new BigDecimal(amount).setScale(2).toPlainString()))
        .andExpect(jsonPath("$.amountChf").value(chf));
  }

  @Test
  void createReturnsTheTransactionAndItsLocation() throws Exception {
    ResultActions created =
        api.post(
            URL,
            """
            {"bookingDate":"2026-11-02","amount":"45.90","currency":"EUR","categoryId":"%s",\
            "tags":["Casa nuova"],"note":" Pane e latte "}\
            """
                .formatted(SPESA));
    String id = JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.id");
    created
        .andExpect(status().isCreated())
        .andExpect(header().string("Location", "/api/v1/transactions/" + id))
        .andExpect(jsonPath("$.type").value("EXPENSE"))
        .andExpect(jsonPath("$.amount").value("45.90"))
        .andExpect(jsonPath("$.amountChf").value("42.69"))
        .andExpect(jsonPath("$.category.id").value(SPESA))
        .andExpect(jsonPath("$.category.name").value("Spesa"))
        .andExpect(jsonPath("$.tags[*].name", contains("Casa nuova")))
        .andExpect(jsonPath("$.note").value("Pane e latte"))
        .andExpect(jsonPath("$.version").value(0));
  }

  @Test
  void refusesAnAmountItCannotConvert() throws Exception {
    // The last rates are 18 days before.
    api.post(URL, withTags(json("2026-11-20", "10", "USD", SPESA), "[\"Nuova\"]"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors", hasSize(1)))
        .andExpect(jsonPath("$.errors[0].field").value("currency"))
        .andExpect(
            jsonPath("$.errors[0].message")
                .value("Nessun cambio BCE per USD nei 14 giorni prima di questa data."));

    assertThat(api.count("transactions")).isZero();
    assertThat(api.count("tags")).isZero();
  }

  @Test
  void typeIsTheOneOfTheCategory() throws Exception {
    api.post(URL, json("2026-11-25", "5000", "CHF", STIPENDIO))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.type").value("INCOME"));
  }

  @Test
  void tagsAreFoundOrCreatedIgnoringCase() throws Exception {
    api.create("/tags", "{\"name\":\"Grecia\"}");

    api.post(
            URL,
            withTags(
                json("2026-11-02", "10", "CHF", VIAGGI), "[\"grecia\",\" Estate \",\"ESTATE\"]"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.tags[*].name", contains("Estate", "Grecia")));

    assertThat(api.count("tags")).isEqualTo(2);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "bookingDate | null | Inserisci una data.",
        "bookingDate | \"2026-12-11\" | La data non può essere nel futuro.",
        "bookingDate | \"1998-12-31\" | Le date prima del 1999 non sono supportate.",
        "amount | null | Inserisci un importo.",
        "amount | \"0\" | Deve essere maggiore di zero.",
        "amount | \"-1\" | Deve essere maggiore di zero.",
        "amount | \"0.00001\" | Troppe cifre.",
        "amount | \"1234567890123456\" | Troppe cifre.",
        "currency | \" \" | Scegli una valuta.",
        "currency | \"RUB\" | Valuta non disponibile.",
        "categoryId | null | Scegli una categoria.",
        "categoryId | \"019b5000-0000-7000-8000-000000000099\" | Scegli una categoria.",
      })
  void rejectsInvalidFields(String field, String value, String message) throws Exception {
    String body =
        """
        {"bookingDate":"2026-12-02","amount":"10","currency":"CHF","categoryId":"%s"}\
        """
            .formatted(SPESA)
            .replaceFirst("\"" + field + "\":\"[^\"]*\"", "\"" + field + "\":" + value);

    api.post(URL, body)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors", hasSize(1)))
        .andExpect(jsonPath("$.errors[0].field").value(field))
        .andExpect(jsonPath("$.errors[0].message").value(message));
    assertThat(api.count("transactions")).isZero();
  }

  @Test
  void rejectsInvalidTagsAndNote() throws Exception {
    String valid = json("2026-12-02", "10", "CHF", SPESA);

    api.post(URL, withTags(valid, "[\"a\"" + ",\"a\"".repeat(20) + "]"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("tags"))
        .andExpect(jsonPath("$.errors[0].message").value("Al massimo 20 etichette."));
    for (String name : List.of(" ", "x".repeat(51))) {
      api.post(URL, withTags(valid, "[\"ok\",\"" + name + "\"]"))
          .andExpect(status().isBadRequest())
          .andExpect(jsonPath("$.errors[0].field").value("tags"))
          .andExpect(jsonPath("$.errors[0].message").value("Da 1 a 50 caratteri."));
    }
    api.post(URL, withTags(valid, "[null]"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("tags"));
    api.post(URL, valid.replace("}", ",\"note\":\"" + "x".repeat(501) + "\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("note"))
        .andExpect(jsonPath("$.errors[0].message").value("Al massimo 500 caratteri."));
    api.post(URL, valid.replace("}", ",\"note\":\"  \"}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.note").value(nullValue()));
  }

  @Test
  void updatesEverythingAndChecksTheVersion() throws Exception {
    String id = api.create(URL, withTags(json("2026-11-02", "10", "CHF", SPESA), "[\"Vecchia\"]"));
    String change =
        """
        {"bookingDate":"2026-12-01","amount":"100","currency":"EUR","categoryId":"%s",\
        "tags":["Nuova"],"note":"Cambiato","version":0}\
        """
            .formatted(RIMBORSI);

    api.put(URL + "/" + id, change)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.bookingDate").value("2026-12-01"))
        .andExpect(jsonPath("$.type").value("INCOME"))
        .andExpect(jsonPath("$.amount").value("100.00"))
        .andExpect(jsonPath("$.amountChf").value("95.00"))
        .andExpect(jsonPath("$.tags[*].name", contains("Nuova")))
        .andExpect(jsonPath("$.note").value("Cambiato"))
        .andExpect(jsonPath("$.version").value(1));
    api.put(URL + "/" + id, change)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("Il movimento è stato modificato nel frattempo: ricarica la pagina."));
    api.put(URL + "/" + id, change.replace(",\"version\":0", ""))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("version"));
  }

  @Test
  void refusesAFormOpenedBeforeItsTagChanged() throws Exception {
    String tag = api.create("/tags", "{\"name\":\"Grecia\"}");
    String id = api.insertTransaction(VIAGGI, "2026-11-02", "10", "CHF", tag);
    String stale = withTags(json("2026-11-02", "10", "CHF", VIAGGI), "[\"Grecia\"],\"version\":%d");

    api.put("/tags/" + tag, "{\"name\":\"Grecia 2026\"}").andExpect(status().isOk());
    api.put(URL + "/" + id, stale.formatted(0)).andExpect(status().isConflict());
    api.get(URL + "/" + id)
        .andExpect(jsonPath("$.version").value(1))
        .andExpect(jsonPath("$.tags[*].name", contains("Grecia 2026")));

    api.delete("/tags/" + tag).andExpect(status().isNoContent());
    api.put(URL + "/" + id, stale.formatted(1)).andExpect(status().isConflict());
    assertThat(api.count("tags")).isZero();
  }

  @Test
  void keepsACurrencyNoLongerPublished() throws Exception {
    ExchangeRateTestData.replaceAll(
        jdbc, List.of(rate("2022-02-25", "CHF", "1.04"), rate("2022-02-25", "RUB", "93.60")));
    String id = api.insertTransaction(SPESA, "2022-02-25", "900", "RUB");
    String json = json("2022-02-25", "900", "RUB", SPESA);

    api.put(URL + "/" + id, json.replace("}", ",\"note\":\"Mosca\",\"version\":0}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.note").value("Mosca"))
        .andExpect(jsonPath("$.amountChf").value("10.00"));
    // A new one in that currency is not possible.
    api.post(URL, json)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].message").value("Valuta non disponibile."));
  }

  @Test
  void filters() throws Exception {
    String grecia = api.create("/tags", "{\"name\":\"Grecia\"}");
    String october = api.insertTransaction(SPESA, "2026-10-31", "1", "CHF");
    String first = api.insertTransaction(SPESA, "2026-11-01", "2", "CHF");
    String trip = api.insertTransaction(VIAGGI, "2026-11-15", "3", "CHF", grecia);
    String refund = api.insertTransaction(RIMBORSI, "2026-11-30", "4", "CHF", grecia);
    String december = api.insertTransaction(STIPENDIO, "2026-12-01", "5", "CHF");

    expectIds("", october, first, trip, refund, december);
    expectIds("?from=2026-11-01&to=2026-11-30", first, trip, refund);
    expectIds("?from=2026-12-01", december);
    expectIds("?to=2026-10-31", october);
    expectIds("?type=INCOME", refund, december);
    expectIds("?categoryId=" + SPESA, october, first);
    expectIds("?tagId=" + grecia, trip, refund);
    expectIds("?type=EXPENSE&tagId=" + grecia, trip);
    api.get(URL + "?from=2026-12-01&to=2026-11-30")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("Intervallo non valido."));
  }

  private void expectIds(String query, String... ids) throws Exception {
    api.get(URL + query)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content[*].id", containsInAnyOrder(ids)))
        .andExpect(jsonPath("$.page.totalElements").value(ids.length));
  }

  @Test
  void pagesAreStable() throws Exception {
    String older = api.create(URL, json("2026-12-01", "1", "CHF", SPESA));
    String a = api.create(URL, json("2026-12-02", "1", "CHF", SPESA));
    String b = api.create(URL, json("2026-12-02", "2", "CHF", SPESA));
    String c = api.create(URL, json("2026-12-02", "3", "CHF", SPESA));

    api.get(URL + "?size=2&page=0")
        .andExpect(jsonPath("$.content[*].id", contains(c, b)))
        .andExpect(jsonPath("$.page.totalPages").value(2));
    api.get(URL + "?size=2&page=1").andExpect(jsonPath("$.content[*].id", contains(a, older)));
    api.get(URL).andExpect(jsonPath("$.page.size").value(50));
  }

  @ParameterizedTest
  @ValueSource(strings = {"/transactions", "/categories", "/tags", "/positions"})
  void listsCheckTheirPaging(String list) throws Exception {
    api.get(list + "?size=9999")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.page.size").value(100));
    api.get(list + "?sort=boh")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("Ordinamento non valido."));
    api.get(list + "?page=2147483647")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("Pagina non valida."));
  }

  @Test
  void readsAndDeletes() throws Exception {
    String id = api.create(URL, withTags(json("2026-12-02", "1", "CHF", SPESA), "[\"Auto\"]"));

    api.get(URL + "/" + id).andExpect(status().isOk());
    api.delete(URL + "/" + id).andExpect(status().isNoContent());
    api.get(URL + "/" + id).andExpect(status().isNotFound());
    api.delete(URL + "/" + id).andExpect(status().isNotFound());
    assertThat(api.count("tags")).isEqualTo(1);
  }

  @Test
  void requiresLogin() throws Exception {
    mvc.perform(get("/api/v1/transactions")).andExpect(status().isUnauthorized());
  }
}

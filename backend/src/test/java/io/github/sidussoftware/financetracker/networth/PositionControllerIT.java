package io.github.sidussoftware.financetracker.networth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.sidussoftware.financetracker.IntegrationTest;
import io.github.sidussoftware.financetracker.TestApi;
import io.github.sidussoftware.financetracker.rates.ExchangeRate;
import io.github.sidussoftware.financetracker.rates.ExchangeRateTestData;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
class PositionControllerIT {

  private static final String URL = "/positions";

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private TestApi api;

  @BeforeEach
  void setUp() throws Exception {
    api = new TestApi(mvc, jdbc);
    LocalDate yesterday = LocalDate.now(ZoneId.of("Europe/Zurich")).minusDays(1);
    ExchangeRateTestData.replaceAll(
        jdbc,
        List.of(
            new ExchangeRate(yesterday, "CHF", new BigDecimal("0.93")),
            new ExchangeRate(yesterday, "USD", new BigDecimal("1.04"))));
  }

  private String createId(String name, String type, String currency) throws Exception {
    return api.create(
        URL,
        """
        {"name":"%s","type":"%s","currency":"%s"}\
        """
            .formatted(name, type, currency));
  }

  private void insertValue(String positionId) {
    jdbc.sql(
            """
            insert into position_values (id, position_id, month, value)
            values (gen_random_uuid(), :position, date '2026-11-01', 100)
            """)
        .param("position", UUID.fromString(positionId))
        .update();
  }

  @Test
  void createsAndListsPositions() throws Exception {
    String body =
        api.post(
                URL,
                """
                {"name":" VWCE ","type":"ETF","currency":"EUR"}\
                """)
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.name").value("VWCE"))
            .andExpect(jsonPath("$.type").value("ETF"))
            .andExpect(jsonPath("$.entryMode").value("QUANTITY_PRICE"))
            .andExpect(jsonPath("$.currency").value("EUR"))
            .andExpect(jsonPath("$.archived").value(false))
            .andExpect(jsonPath("$.hasValues").value(false))
            .andExpect(jsonPath("$.version").value(0))
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = JsonPath.read(body, "$.id");

    api.get(URL)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content[0].id").value(id))
        .andExpect(jsonPath("$.content[0].name").value("VWCE"))
        .andExpect(jsonPath("$.page.totalElements").value(1));
  }

  @Test
  void createReturnsLocation() throws Exception {
    String location =
        api.post(
                URL,
                """
                {"name":"UBS","type":"CONTO","currency":"CHF"}\
                """)
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getHeader("Location");
    String body = api.get(URL).andReturn().getResponse().getContentAsString();
    assertThat(location).isEqualTo("/api/v1/positions/" + JsonPath.read(body, "$.content[0].id"));
  }

  @Test
  void rejectsDuplicateNameIgnoringCase() throws Exception {
    createId("UBS", "CONTO", "CHF");

    api.post(
            URL,
            """
            {"name":"ubs","type":"CONTO","currency":"CHF"}\
            """)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.detail").value("Esiste già una posizione con questo nome."));
  }

  @Test
  void rejectsRenamingToATakenName() throws Exception {
    createId("UBS", "CONTO", "CHF");
    String other = createId("Raiffeisen", "CONTO", "CHF");

    api.put(
            URL + "/" + other,
            """
            {"name":"ubs","type":"CONTO","currency":"CHF","archived":false,"version":0}\
            """)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.detail").value("Esiste già una posizione con questo nome."));
  }

  @Test
  void rejectsBlankNameAndUnknownCurrency() throws Exception {
    api.post(
            URL,
            """
            {"name":"","type":"CONTO","currency":"RUB"}\
            """)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("name", "currency")));

    api.post(
            URL,
            """
            {"name":"Rubli","type":"CONTO","currency":"RUB"}\
            """)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("currency"))
        .andExpect(jsonPath("$.errors[0].message").value("Valuta non disponibile."));
  }

  @Test
  void acceptsRecentCurrency() throws Exception {
    createId("Apple", "AZIONI", "USD");
  }

  @Test
  void renamesAndArchives() throws Exception {
    String id = createId("UBS", "CONTO", "CHF");

    api.put(
            URL + "/" + id,
            """
            {"name":"UBS privato","type":"CONTO","currency":"CHF","archived":true,"version":0}\
            """)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("UBS privato"))
        .andExpect(jsonPath("$.archived").value(true))
        .andExpect(jsonPath("$.version").value(1));
  }

  @Test
  void staleVersionIsConflict() throws Exception {
    String id = createId("UBS", "CONTO", "CHF");
    String rename =
        """
        {"name":"%s","type":"CONTO","currency":"CHF","archived":false,"version":0}\
        """;

    api.put(URL + "/" + id, rename.formatted("UBS 1")).andExpect(status().isOk());
    api.put(URL + "/" + id, rename.formatted("UBS 2"))
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("La posizione è stata modificata nel frattempo: ricarica la pagina."));
  }

  @Test
  void typeAndCurrencyAreLockedOnceValuesExist() throws Exception {
    String id = createId("UBS", "CONTO", "CHF");
    insertValue(id);

    api.put(
            URL + "/" + id,
            """
            {"name":"UBS","type":"CONTO","currency":"EUR","archived":false,"version":0}\
            """)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("Tipo e valuta non si possono cambiare: la posizione ha già dei valori."));
    api.put(
            URL + "/" + id,
            """
            {"name":"UBS","type":"ALTRO","currency":"CHF","archived":false,"version":0}\
            """)
        .andExpect(status().isConflict());
    api.put(
            URL + "/" + id,
            """
            {"name":"UBS privato","type":"CONTO","currency":"CHF","archived":false,"version":0}\
            """)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.hasValues").value(true));
  }

  @Test
  void deleteRules() throws Exception {
    String empty = createId("Vuota", "CONTO", "CHF");
    String used = createId("Usata", "CONTO", "CHF");
    insertValue(used);

    api.delete(URL + "/" + empty).andExpect(status().isNoContent());
    assertThat(
            jdbc.sql("select count(*) from positions where id = :id")
                .param("id", UUID.fromString(empty))
                .query(Long.class)
                .single())
        .isZero();
    api.delete(URL + "/" + used)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("La posizione ha dei valori: archiviala invece di cancellarla."));
    api.delete(URL + "/" + UUID.randomUUID().toString()).andExpect(status().isNotFound());
  }

  @Test
  void requiresLogin() throws Exception {
    mvc.perform(get("/api/v1/positions")).andExpect(status().isUnauthorized());
  }

  @Test
  void checkConstraintRejectsValueNotEqualToQuantityTimesPrice() throws Exception {
    String id = createId("VWCE", "ETF", "EUR");

    assertThatThrownBy(() ->
            jdbc.sql(
                    """
                    insert into position_values (id, position_id, month, quantity, price, value)
                    values (gen_random_uuid(), :position, date '2026-11-01', 3, 2, 7)
                    """)
                .param("position", UUID.fromString(id))
                .update())
        .isInstanceOf(DataIntegrityViolationException.class);
  }
}

package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static io.github.sidussoftware.financetracker.TestLogin.realCsrf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import io.github.sidussoftware.financetracker.rates.ExchangeRate;
import io.github.sidussoftware.financetracker.rates.ExchangeRateTestData;
import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class PositionControllerIT {

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private Cookie session;

  @BeforeEach
  void setUp() throws Exception {
    jdbc.sql("delete from position_values").update();
    jdbc.sql("delete from positions").update();
    LocalDate yesterday = LocalDate.now(ZoneId.of("Europe/Zurich")).minusDays(1);
    ExchangeRateTestData.replaceAll(
        jdbc,
        List.of(
            new ExchangeRate(yesterday, "CHF", new BigDecimal("0.93")),
            new ExchangeRate(yesterday, "USD", new BigDecimal("1.04"))));
    session = login(mvc);
  }

  private ResultActions create(String json) throws Exception {
    return mvc.perform(
        post("/api/v1/positions")
            .cookie(session)
            .with(realCsrf(mvc))
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  private String createId(String name, String type, String currency) throws Exception {
    String body =
        create(
                """
                {"name":"%s","type":"%s","currency":"%s"}\
                """
                    .formatted(name, type, currency))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return JsonPath.read(body, "$.id");
  }

  private ResultActions update(String id, String json) throws Exception {
    return mvc.perform(
        put("/api/v1/positions/" + id)
            .cookie(session)
            .with(realCsrf(mvc))
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  private ResultActions remove(String id) throws Exception {
    return mvc.perform(delete("/api/v1/positions/" + id).cookie(session).with(realCsrf(mvc)));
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
        create(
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

    mvc.perform(get("/api/v1/positions").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content[0].id").value(id))
        .andExpect(jsonPath("$.content[0].name").value("VWCE"))
        .andExpect(jsonPath("$.page.totalElements").value(1));
  }

  @Test
  void createReturnsLocation() throws Exception {
    String location =
        create(
                """
                {"name":"UBS","type":"CONTO","currency":"CHF"}\
                """)
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getHeader("Location");
    String body =
        mvc.perform(get("/api/v1/positions").cookie(session))
            .andReturn()
            .getResponse()
            .getContentAsString();
    assertThat(location).isEqualTo("/api/v1/positions/" + JsonPath.read(body, "$.content[0].id"));
  }

  @Test
  void rejectsDuplicateNameIgnoringCase() throws Exception {
    createId("UBS", "CONTO", "CHF");

    create(
            """
            {"name":"ubs","type":"CONTO","currency":"CHF"}\
            """)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.detail").value("Esiste già una posizione con questo nome."));
  }

  @Test
  void rejectsBlankNameAndUnknownCurrency() throws Exception {
    create(
            """
            {"name":"","type":"CONTO","currency":"RUB"}\
            """)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("name", "currency")));

    create(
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

    update(
            id,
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

    update(id, rename.formatted("UBS 1")).andExpect(status().isOk());
    update(id, rename.formatted("UBS 2"))
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("La posizione è stata modificata nel frattempo: ricarica la pagina."));
  }

  @Test
  void typeAndCurrencyAreLockedOnceValuesExist() throws Exception {
    String id = createId("UBS", "CONTO", "CHF");
    insertValue(id);

    update(
            id,
            """
            {"name":"UBS","type":"CONTO","currency":"EUR","archived":false,"version":0}\
            """)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("Tipo e valuta non si possono cambiare: la posizione ha già dei valori."));
    update(
            id,
            """
            {"name":"UBS","type":"ALTRO","currency":"CHF","archived":false,"version":0}\
            """)
        .andExpect(status().isConflict());
    update(
            id,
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

    remove(empty).andExpect(status().isNoContent());
    assertThat(
            jdbc.sql("select count(*) from positions where id = :id")
                .param("id", UUID.fromString(empty))
                .query(Long.class)
                .single())
        .isZero();
    remove(used)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("La posizione ha dei valori: archiviala invece di cancellarla."));
    remove(UUID.randomUUID().toString()).andExpect(status().isNotFound());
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

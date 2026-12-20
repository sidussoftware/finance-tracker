package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static io.github.sidussoftware.financetracker.TestLogin.realCsrf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.time.Clock;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class MonthIT {

  static final String UBS = "019b0000-0000-7000-8000-000000000001";
  static final String VWCE = "019b0000-0000-7000-8000-000000000002";
  static final String APPLE = "019b0000-0000-7000-8000-000000000003";

  @TestBean Clock clock;

  static Clock clock() {
    return Clock.fixed(
        ZonedDateTime.of(2026, 12, 1, 9, 0, 0, 0, ZoneId.of("Europe/Zurich")).toInstant(),
        ZoneId.of("Europe/Zurich"));
  }

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private Cookie session;

  @BeforeEach
  void setUp() throws Exception {
    jdbc.sql("delete from position_values").update();
    jdbc.sql("delete from positions").update();
    jdbc.sql("delete from exchange_rates").update();
    jdbc.sql(
            """
            insert into exchange_rates (id, rate_date, currency, rate)
            select gen_random_uuid(), d, c.currency, c.rate
              from generate_series(date '2026-10-01', date '2026-11-30', interval '1 day') d,
                   (values ('CHF', 0.9300), ('USD', 1.0400)) c(currency, rate)
            """)
        .update();
    jdbc.sql(
            """
            insert into positions (id, name, type, currency) values
              (cast(:ubs as uuid), 'UBS', 'CONTO', 'CHF'),
              (cast(:vwce as uuid), 'VWCE', 'ETF', 'EUR'),
              (cast(:apple as uuid), 'Apple', 'AZIONI', 'USD')
            """)
        .param("ubs", UBS)
        .param("vwce", VWCE)
        .param("apple", APPLE)
        .update();
    session = login(mvc);
  }

  private ResultActions save(String month, String values) throws Exception {
    return mvc.perform(
        put("/api/v1/net-worth/months/" + month)
            .cookie(session)
            .with(realCsrf(mvc))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"values\":[" + values + "]}"));
  }

  private ResultActions read(String month) throws Exception {
    return mvc.perform(get("/api/v1/net-worth/months/" + month).cookie(session));
  }

  private static String total(String position, String value) {
    return """
    {"positionId":"%s","value":"%s"}\
    """
        .formatted(position, value);
  }

  private static String quantityPrice(String position, String quantity, String price) {
    return """
    {"positionId":"%s","quantity":"%s","price":"%s"}\
    """
        .formatted(position, quantity, price);
  }

  private static String row(String position) {
    return "$.rows[?(@.positionId == '" + position + "')]";
  }

  @Test
  void nullRowRejected() throws Exception {
    save("2026-11", "null")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0]"));
  }

  @Test
  void savesAndReadsAMonth() throws Exception {
    save("2026-11", total(UBS, "12400") + "," + quantityPrice(VWCE, "45", "118.20"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalChf").value("17346.67"));

    read("2026-11")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.month").value("2026-11"))
        .andExpect(jsonPath("$.conversionDate").value("2026-11-30"))
        .andExpect(jsonPath("$.prefilled").value(false))
        .andExpect(jsonPath("$.rows.length()").value(3))
        .andExpect(jsonPath("$.rows[0].name").value("UBS"))
        .andExpect(jsonPath("$.rows[0].valueChf").value("12400.00"))
        .andExpect(jsonPath("$.rows[1].name").value("VWCE"))
        .andExpect(jsonPath("$.rows[1].entryMode").value("QUANTITY_PRICE"))
        .andExpect(jsonPath("$.rows[1].value").value("5319.0000"))
        .andExpect(jsonPath("$.rows[1].valueChf").value("4946.67"))
        .andExpect(jsonPath("$.rows[2].name").value("Apple"))
        .andExpect(jsonPath("$.rows[2].value").value(nullValue()))
        .andExpect(jsonPath("$.totalChf").value("17346.67"));
  }

  @Test
  void convertsUsd() throws Exception {
    save("2026-11", quantityPrice(APPLE, "1", "104")).andExpect(status().isOk());

    read("2026-11").andExpect(jsonPath(row(APPLE) + ".valueChf").value("93.00"));
  }

  @Test
  void saveReplacesTheWholeMonth() throws Exception {
    save("2026-11", total(UBS, "100") + "," + quantityPrice(VWCE, "1", "10"))
        .andExpect(status().isOk());
    save("2026-11", total(UBS, "200")).andExpect(status().isOk());

    read("2026-11")
        .andExpect(jsonPath(row(UBS) + ".value").value("200.0000"))
        .andExpect(jsonPath(row(VWCE) + ".value").value(contains(nullValue())));
    assertThat(
            jdbc.sql("select count(*) from position_values where month = date '2026-11-01'")
                .query(Long.class)
                .single())
        .isEqualTo(1);
  }

  @Test
  void invalidRowSavesNothing() throws Exception {
    save("2026-11", total(UBS, "100")).andExpect(status().isOk());

    save(
            "2026-11",
            total(UBS, "200")
                + ","
                + """
                {"positionId":"%s","quantity":"1"}\
                """
                    .formatted(VWCE))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[1].price"))
        .andExpect(jsonPath("$.errors[0].message").value("Inserisci quantità e prezzo."));

    read("2026-11").andExpect(jsonPath(row(UBS) + ".value").value("100.0000"));
  }

  @Test
  void totalTypeRejectsQuantity() throws Exception {
    save("2026-11", quantityPrice(UBS, "1", "10"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0].quantity"))
        .andExpect(
            jsonPath("$.errors[0].message").value("Questa posizione si inserisce come totale."));
  }

  @Test
  void negativeValueRejected() throws Exception {
    save("2026-11", total(UBS, "-1"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0].value"))
        .andExpect(jsonPath("$.errors[0].message").value("Non può essere negativo."));
  }

  @Test
  void unknownAndRepeatedPositionsRejected() throws Exception {
    save(
            "2026-11",
            total("019b0000-0000-7000-8000-0000000000ff", "1")
                + ","
                + total(UBS, "1")
                + ","
                + total(UBS, "2"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0].positionId"))
        .andExpect(jsonPath("$.errors[0].message").value("Posizione inesistente."))
        .andExpect(jsonPath("$.errors[1].field").value("values[2].positionId"))
        .andExpect(jsonPath("$.errors[1].message").value("Posizione ripetuta."));
  }

  @Test
  void tooManyDecimalsRejected() throws Exception {
    save("2026-11", total(UBS, "1.00001"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0].value"))
        .andExpect(jsonPath("$.errors[0].message").value("Troppe cifre."));
  }

  @Test
  void computesDeltaAgainstPreviousMonth() throws Exception {
    save("2026-10", total(UBS, "12050")).andExpect(status().isOk());
    save("2026-11", total(UBS, "12400")).andExpect(status().isOk());

    read("2026-11")
        .andExpect(jsonPath(row(UBS) + ".previousValueChf").value("12050.00"))
        .andExpect(jsonPath(row(UBS) + ".deltaChf").value("350.00"))
        .andExpect(jsonPath(row(UBS) + ".deltaPercent").value("2.90"))
        .andExpect(jsonPath("$.previousTotalChf").value("12050.00"))
        .andExpect(jsonPath("$.deltaChf").value("350.00"))
        .andExpect(jsonPath("$.deltaPercent").value("2.90"));
  }

  @Test
  void deltaIsNullWithoutComparablePreviousValue() throws Exception {
    save("2026-09", total(UBS, "100")).andExpect(status().isOk());
    save("2026-10", total(UBS, "100") + "," + quantityPrice(VWCE, "0", "10"))
        .andExpect(status().isOk());
    save(
            "2026-11",
            total(UBS, "100")
                + ","
                + quantityPrice(VWCE, "1", "10")
                + ","
                + quantityPrice(APPLE, "1", "104"))
        .andExpect(status().isOk());

    read("2026-11")
        .andExpect(jsonPath(row(APPLE) + ".deltaChf").value(contains(nullValue())))
        .andExpect(jsonPath(row(APPLE) + ".deltaPercent").value(contains(nullValue())))
        .andExpect(jsonPath(row(VWCE) + ".deltaChf").value("9.30"))
        .andExpect(jsonPath(row(VWCE) + ".deltaPercent").value(contains(nullValue())));
    read("2026-09")
        .andExpect(jsonPath("$.totalChf").value("100.00"))
        .andExpect(jsonPath("$.previousTotalChf").value(nullValue()))
        .andExpect(jsonPath("$.deltaChf").value(nullValue()))
        .andExpect(jsonPath("$.deltaPercent").value(nullValue()));
  }

  @Test
  void prefillsFromLastMonthWithValues() throws Exception {
    save("2026-09", total(UBS, "500")).andExpect(status().isOk());

    read("2026-11")
        .andExpect(jsonPath("$.prefilled").value(true))
        .andExpect(jsonPath("$.prefilledFrom").value("2026-09"))
        .andExpect(jsonPath(row(UBS) + ".value").value("500.0000"))
        .andExpect(jsonPath(row(UBS) + ".valueChf").value(contains(nullValue())))
        .andExpect(jsonPath("$.totalChf").value(nullValue()));
    read("2026-08")
        .andExpect(jsonPath("$.prefilled").value(false))
        .andExpect(jsonPath("$.prefilledFrom").value(nullValue()))
        .andExpect(jsonPath(row(UBS) + ".value").value(contains(nullValue())));
  }

  @Test
  void archivedPositionOnlyInItsMonths() throws Exception {
    save("2026-10", total(UBS, "1") + "," + quantityPrice(APPLE, "1", "104"))
        .andExpect(status().isOk());
    jdbc.sql("update positions set archived = true where id = cast(:id as uuid)")
        .param("id", APPLE)
        .update();

    read("2026-10")
        .andExpect(jsonPath(row(APPLE) + ".archived").value(true))
        .andExpect(jsonPath(row(APPLE) + ".value").value("104.0000"));
    read("2026-09").andExpect(jsonPath("$.rows[?(@.name == 'Apple')]").isEmpty());
    read("2026-11")
        .andExpect(jsonPath("$.prefilled").value(true))
        .andExpect(jsonPath("$.rows[?(@.name == 'Apple')]").isEmpty());
  }

  @Test
  void savesCurrentMonthOnItsFirstDay() throws Exception {
    save("2026-12", quantityPrice(APPLE, "1", "10")).andExpect(status().isOk());

    read("2026-12").andExpect(jsonPath("$.conversionDate").value("2026-12-01"));
  }

  @Test
  void rejectsValueWithoutRecentRate() throws Exception {
    save("2026-08", quantityPrice(APPLE, "1", "10"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("values[0]"))
        .andExpect(
            jsonPath("$.errors[0].message")
                .value("Nessun cambio BCE per USD negli ultimi 14 giorni di questo mese."));
    save("2026-08", total(UBS, "10")).andExpect(status().isOk());
  }

  @Test
  void rejectsFutureAndPre1999Months() throws Exception {
    save("2027-01", total(UBS, "1"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("Non si possono inserire mesi futuri."));
    read("1998-12")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("I mesi prima di gennaio 1999 non sono supportati."));
    read("2026-13").andExpect(status().isBadRequest());
  }
}

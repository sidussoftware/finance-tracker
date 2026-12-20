package io.github.sidussoftware.financetracker.networth;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class SummaryIT {

  static final String UBS = "019b0000-0000-7000-8000-000000000001";
  static final String VWCE = "019b0000-0000-7000-8000-000000000002";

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
            select gen_random_uuid(), d, 'CHF', 0.9300
              from generate_series(date '2026-10-01', date '2026-11-30', interval '1 day') d
            """)
        .update();
    jdbc.sql(
            """
            insert into positions (id, name, type, currency) values
              (cast(:ubs as uuid), 'UBS', 'CONTO', 'CHF'),
              (cast(:vwce as uuid), 'VWCE', 'ETF', 'EUR')
            """)
        .param("ubs", UBS)
        .param("vwce", VWCE)
        .update();
    session = login(mvc);
  }

  private void value(String position, String month, String value) {
    jdbc.sql(
            """
            insert into position_values (id, position_id, month, value)
            values (gen_random_uuid(), cast(:position as uuid), cast(:month as date), cast(:value as numeric))
            """)
        .param("position", position)
        .param("month", month + "-01")
        .param("value", value)
        .update();
  }

  private ResultActions summary(String query) throws Exception {
    return mvc.perform(get("/api/v1/net-worth/summary" + query).cookie(session));
  }

  @Test
  void summarizesMonthsAndTypes() throws Exception {
    value(UBS, "2026-10", "12050");
    value(VWCE, "2026-10", "5238");
    value(UBS, "2026-11", "12400");
    value(VWCE, "2026-11", "5319");

    summary("?from=2026-10&to=2026-11")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.months.length()").value(2))
        .andExpect(jsonPath("$.months[0].month").value("2026-10"))
        .andExpect(jsonPath("$.months[0].totalChf").value("16921.34"))
        .andExpect(jsonPath("$.months[1].month").value("2026-11"))
        .andExpect(jsonPath("$.months[1].totalChf").value("17346.67"))
        .andExpect(jsonPath("$.months[1].deltaChf").value("425.33"))
        .andExpect(jsonPath("$.months[1].deltaPercent").value("2.51"))
        .andExpect(jsonPath("$.months[1].byType.length()").value(2))
        .andExpect(jsonPath("$.months[1].byType[0].type").value("CONTO"))
        .andExpect(jsonPath("$.months[1].byType[0].totalChf").value("12400.00"))
        .andExpect(jsonPath("$.months[1].byType[1].type").value("ETF"))
        .andExpect(jsonPath("$.months[1].byType[1].totalChf").value("4946.67"));
  }

  @Test
  void firstMonthHasNoDelta() throws Exception {
    value(UBS, "2026-10", "100");

    summary("?from=2026-01&to=2026-11")
        .andExpect(jsonPath("$.months.length()").value(1))
        .andExpect(jsonPath("$.months[0].deltaChf").value(nullValue()))
        .andExpect(jsonPath("$.months[0].deltaPercent").value(nullValue()));
  }

  @Test
  void deltaUsesMonthBeforeFrom() throws Exception {
    value(UBS, "2026-09", "1000");
    value(UBS, "2026-10", "1100");

    summary("?from=2026-10&to=2026-10")
        .andExpect(jsonPath("$.months.length()").value(1))
        .andExpect(jsonPath("$.months[0].deltaChf").value("100.00"))
        .andExpect(jsonPath("$.months[0].deltaPercent").value("10.00"));
  }

  @Test
  void defaultsToLast24Months() throws Exception {
    value(UBS, "2024-12", "1");
    value(UBS, "2025-01", "2");

    summary("")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.months.length()").value(1))
        .andExpect(jsonPath("$.months[0].month").value("2025-01"));
  }

  @Test
  void rejectsFromAfterTo() throws Exception {
    summary("?from=2026-11&to=2026-10")
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.detail").value("Intervallo non valido."));
  }
}

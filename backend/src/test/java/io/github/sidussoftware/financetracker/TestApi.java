package io.github.sidussoftware.financetracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * The API as the logged-in owner, on a database without transactions, tags, own categories and
 * positions.
 */
public final class TestApi {

  public static final String STIPENDIO = "019b5000-0000-7000-8000-000000000012";
  public static final String RIMBORSI = "019b5000-0000-7000-8000-000000000013";
  public static final String SPESA = "019b5000-0000-7000-8000-000000000002";
  public static final String VIAGGI = "019b5000-0000-7000-8000-000000000008";

  /** The app's clock, stopped in the morning of the given day. */
  public static Clock clockAt(String date) {
    ZoneId zone = ZoneId.of("Europe/Zurich");
    return Clock.fixed(LocalDate.parse(date).atTime(9, 0).atZone(zone).toInstant(), zone);
  }

  private final MockMvc mvc;
  private final JdbcClient jdbc;
  private final Cookie session;

  public TestApi(MockMvc mvc, JdbcClient jdbc) throws Exception {
    this.mvc = mvc;
    this.jdbc = jdbc;
    jdbc.sql("delete from position_values").update();
    jdbc.sql("delete from positions").update();
    jdbc.sql("delete from transactions").update();
    jdbc.sql("delete from tags").update();
    jdbc.sql("delete from categories where id::text not like '019b5000%'").update();
    this.session = TestLogin.login(mvc);
  }

  public ResultActions get(String path) throws Exception {
    return mvc.perform(request(HttpMethod.GET, "/api/v1" + path).cookie(session));
  }

  public ResultActions post(String path, String json) throws Exception {
    return write(HttpMethod.POST, path, json);
  }

  public ResultActions put(String path, String json) throws Exception {
    return write(HttpMethod.PUT, path, json);
  }

  public ResultActions delete(String path) throws Exception {
    return write(HttpMethod.DELETE, path, "");
  }

  /** Posts a valid body and returns the new id. */
  public String create(String path, String json) throws Exception {
    return JsonPath.read(
        post(path, json)
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString(),
        "$.id");
  }

  private ResultActions write(HttpMethod method, String path, String json) throws Exception {
    return mvc.perform(
        request(method, "/api/v1" + path)
            .cookie(session)
            .with(TestLogin.realCsrf(mvc))
            .contentType(MediaType.APPLICATION_JSON)
            .content(json));
  }

  /** Stores a transaction straight in the database, without the rules of the API. */
  public String insertTransaction(
      String categoryId, String date, String amount, String currency, String... tagIds) {
    UUID id = UUID.randomUUID();
    jdbc.sql(
            """
            insert into transactions (id, booking_date, amount, currency, category_id)
            values (:id, cast(:date as date), cast(:amount as numeric), :currency, :category)
            """)
        .param("id", id)
        .param("date", date)
        .param("amount", amount)
        .param("currency", currency)
        .param("category", UUID.fromString(categoryId))
        .update();
    for (String tagId : tagIds) {
      jdbc.sql("insert into transaction_tags (transaction_id, tag_id) values (:id, :tag)")
          .param("id", id)
          .param("tag", UUID.fromString(tagId))
          .update();
    }
    return id.toString();
  }

  public long count(String table) {
    return jdbc.sql("select count(*) from " + table).query(Long.class).single();
  }
}

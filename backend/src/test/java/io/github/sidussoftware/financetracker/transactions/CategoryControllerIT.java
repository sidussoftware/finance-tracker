package io.github.sidussoftware.financetracker.transactions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.sidussoftware.financetracker.IntegrationTest;
import io.github.sidussoftware.financetracker.TestApi;
import java.sql.Timestamp;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
class CategoryControllerIT {

  private static final String URL = "/categories";

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private TestApi api;

  @BeforeEach
  void setUp() throws Exception {
    api = new TestApi(mvc, jdbc);
  }

  private static String json(String name, String type) {
    return """
    {"name":"%s","type":"%s"}\
    """
        .formatted(name, type);
  }

  @Test
  void startsWithTheInitialCategories() throws Exception {
    api.get(URL)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.page.totalElements").value(16))
        .andExpect(
            jsonPath(
                "$.content[?(@.type == 'EXPENSE')].name",
                containsInAnyOrder(
                    "Casa",
                    "Spesa",
                    "Trasporti",
                    "Salute",
                    "Assicurazioni",
                    "Tasse",
                    "Svago",
                    "Viaggi",
                    "Abbigliamento",
                    "Regali",
                    "Altro")))
        .andExpect(
            jsonPath(
                "$.content[?(@.type == 'INCOME')].name",
                containsInAnyOrder(
                    "Stipendio", "Rimborsi", "Interessi e dividendi", "Regali", "Altro")))
        .andExpect(jsonPath("$.content[*].transactionCount", everyItem(is(0))));
  }

  @Test
  void createsRenamesAndDeletesACategory() throws Exception {
    String id = api.create(URL, json(" Animali ", "EXPENSE"));
    api.get(URL).andExpect(jsonPath("$.content[?(@.id == '%s')].name", id).value("Animali"));

    api.put(URL + "/" + id, json("Cane", "EXPENSE"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(id))
        .andExpect(jsonPath("$.name").value("Cane"));

    api.delete(URL + "/" + id).andExpect(status().isNoContent());
    api.put(URL + "/" + id, json("Cane", "EXPENSE")).andExpect(status().isNotFound());
    api.delete(URL + "/" + id).andExpect(status().isNotFound());
  }

  @Test
  void aChangeMovesOnlyUpdatedAt() throws Exception {
    String id = api.create(URL, json("Animali", "EXPENSE"));
    Map<String, Object> created = timestamps(id);
    api.put(URL + "/" + id, json("Cane", "EXPENSE")).andExpect(status().isOk());

    Map<String, Object> changed = timestamps(id);
    assertThat(changed.get("created_at")).isEqualTo(created.get("created_at"));
    assertThat((Timestamp) changed.get("updated_at"))
        .isAfter((Timestamp) created.get("updated_at"));
  }

  private Map<String, Object> timestamps(String id) {
    return jdbc.sql("select created_at, updated_at from categories where id = cast(:id as uuid)")
        .param("id", id)
        .query()
        .singleRow();
  }

  @Test
  void createReturnsLocation() throws Exception {
    var result = api.post(URL, json("Animali", "EXPENSE")).andExpect(status().isCreated());
    String id = JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    result.andExpect(header().string("Location", "/api/v1/categories/" + id));
  }

  @Test
  void sameNameIsAllowedOnlyAcrossTypes() throws Exception {
    api.post(URL, json("casa", "EXPENSE"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.detail").value("Esiste già una categoria con questo nome."));

    String income = api.create(URL, json("Casa", "INCOME"));
    // Moving it to the other type meets the same name there.
    api.put(URL + "/" + income, json("Casa", "EXPENSE")).andExpect(status().isConflict());
    // Changing only the case of its own name is fine.
    api.put(URL + "/" + income, json("CASA", "INCOME")).andExpect(status().isOk());
  }

  @Test
  void unusedCategoryCanChangeType() throws Exception {
    String id = api.create(URL, json("Animali", "EXPENSE"));
    api.put(URL + "/" + id, json("Animali", "INCOME"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.type").value("INCOME"));
  }

  @Test
  void usedCategoryIsLocked() throws Exception {
    String id = api.create(URL, json("Animali", "EXPENSE"));
    api.insertTransaction(id, "2026-11-02", "10", "CHF");

    api.put(URL + "/" + id, json("Animali", "INCOME"))
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("Il tipo non si può cambiare: la categoria ha dei movimenti."));
    api.put(URL + "/" + id, json("Cane", "EXPENSE"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.transactionCount").value(1));
    api.get(URL).andExpect(jsonPath("$.content[?(@.name == 'Cane')].transactionCount").value(1));
    api.delete(URL + "/" + id)
        .andExpect(status().isConflict())
        .andExpect(
            jsonPath("$.detail")
                .value("La categoria ha dei movimenti: spostali prima in un'altra categoria."));
    assertThat(api.count("transactions")).isEqualTo(1);
  }

  @Test
  void rejectsInvalidCategory() throws Exception {
    api.post(
            URL,
            """
            {"name":" ","type":null}\
            """)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors", hasSize(2)))
        .andExpect(jsonPath("$.errors[?(@.field == 'name')].message").value("Inserisci un nome."))
        .andExpect(jsonPath("$.errors[?(@.field == 'type')].message").value("Scegli un tipo."));
    api.post(URL, json("x".repeat(51), "EXPENSE"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("name"))
        .andExpect(jsonPath("$.errors[0].message").value("Al massimo 50 caratteri."));
  }

  @Test
  void requiresLogin() throws Exception {
    mvc.perform(get("/api/v1/categories")).andExpect(status().isUnauthorized());
  }
}

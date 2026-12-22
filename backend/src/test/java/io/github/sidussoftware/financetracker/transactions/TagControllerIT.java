package io.github.sidussoftware.financetracker.transactions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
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
class TagControllerIT {

  private static final String URL = "/tags";

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  private TestApi api;

  @BeforeEach
  void setUp() throws Exception {
    api = new TestApi(mvc, jdbc);
  }

  private static String json(String name) {
    return """
    {"name":"%s"}\
    """
        .formatted(name);
  }

  @Test
  void createsRenamesAndDeletesATag() throws Exception {
    var created = api.post(URL, json(" Grecia ")).andExpect(status().isCreated());
    String id = JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.id");
    created.andExpect(header().string("Location", "/api/v1/tags/" + id));

    api.get(URL)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.page.totalElements").value(1))
        .andExpect(jsonPath("$.content[0].name").value("Grecia"))
        .andExpect(jsonPath("$.content[0].transactionCount").value(0));
    api.put(URL + "/" + id, json("Vacanza Grecia"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Vacanza Grecia"));
    api.delete(URL + "/" + id).andExpect(status().isNoContent());
    api.put(URL + "/" + id, json("Grecia")).andExpect(status().isNotFound());
    api.delete(URL + "/" + id).andExpect(status().isNotFound());
    api.get(URL).andExpect(status().isOk()).andExpect(jsonPath("$.page.totalElements").value(0));
  }

  @Test
  void rejectsDuplicateTagIgnoringCase() throws Exception {
    api.create(URL, json("Grecia"));
    String other = api.create(URL, json("Auto"));

    api.post(URL, json("GRECIA"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.detail").value("Esiste già un'etichetta con questo nome."));
    api.put(URL + "/" + other, json("grecia")).andExpect(status().isConflict());
    api.put(URL + "/" + other, json("AUTO")).andExpect(status().isOk());
  }

  @Test
  void rejectsInvalidTag() throws Exception {
    api.post(URL, json(" "))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].message").value("Inserisci un nome."));
    api.post(URL, json("x".repeat(51)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].message").value("Al massimo 50 caratteri."));
  }

  @Test
  void deletingATagKeepsItsTransactions() throws Exception {
    String tag = api.create(URL, json("Grecia"));
    api.insertTransaction(TestApi.VIAGGI, "2026-11-02", "10", "CHF", tag);
    api.get(URL).andExpect(jsonPath("$.content[0].transactionCount").value(1));

    api.delete(URL + "/" + tag).andExpect(status().isNoContent());

    assertThat(api.count("transactions")).isEqualTo(1);
    assertThat(api.count("transaction_tags")).isZero();
  }

  @Test
  void requiresLogin() throws Exception {
    mvc.perform(get("/api/v1/tags")).andExpect(status().isUnauthorized());
  }
}

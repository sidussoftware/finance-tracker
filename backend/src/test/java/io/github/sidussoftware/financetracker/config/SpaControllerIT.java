package io.github.sidussoftware.financetracker.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

@IntegrationTest
class SpaControllerIT {

  @Autowired MockMvc mvc;

  @Test
  void deepLinkForwardsToIndex() throws Exception {
    mvc.perform(get("/patrimonio"))
        .andExpect(status().isOk())
        .andExpect(forwardedUrl("/index.html"));
  }

  @Test
  void nestedDeepLinkForwardsToIndex() throws Exception {
    mvc.perform(get("/movimenti/report")).andExpect(forwardedUrl("/index.html"));
  }

  @Test
  void threeLevelDeepLinkForwardsToIndex() throws Exception {
    mvc.perform(get("/patrimonio/2026-11/x")).andExpect(forwardedUrl("/index.html"));
  }

  @Test
  void topLevelFileIsNotForwarded() throws Exception {
    mvc.perform(get("/missing.js")).andExpect(status().isNotFound());
  }

  @Test
  void apiIsNotForwarded() throws Exception {
    mvc.perform(get("/api/v1/unknown")).andExpect(status().isUnauthorized());
  }

  /** The browser keeps the files and asks if they changed, instead of downloading them again. */
  @Test
  void filesAreRevalidatedNotDownloadedAgain() throws Exception {
    var modified =
        mvc.perform(get("/file.txt"))
            .andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-cache"))
            .andReturn()
            .getResponse()
            .getHeader("Last-Modified");
    mvc.perform(get("/file.txt").header("If-Modified-Since", modified))
        .andExpect(status().isNotModified());
  }

  @Test
  void filesAreNotForwarded() throws Exception {
    mvc.perform(get("/assets/x.js")).andExpect(status().isNotFound());
  }
}

package io.github.sidussoftware.financetracker.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class AuthControllerIT {

  private static final String VALID =
      """
      {"username":"owner","password":"test-password"}\
      """;

  @Autowired MockMvc mvc;
  @Autowired JdbcClient jdbc;

  /**
   * The CSRF token the way the SPA gets it: the XSRF-TOKEN cookie from any API response, sent back
   * in the header. (Spring Security Test's csrf() would switch the app to session-stored tokens for
   * the rest of the test run, so it is not used here.)
   */
  private RequestPostProcessor realCsrf() throws Exception {
    Cookie token =
        mvc.perform(get("/api/v1/auth/me")).andReturn().getResponse().getCookie("XSRF-TOKEN");
    return request -> {
      var cookies =
          new ArrayList<>(List.of(Optional.ofNullable(request.getCookies()).orElse(new Cookie[0])));
      cookies.add(token);
      request.setCookies(cookies.toArray(Cookie[]::new));
      request.addHeader("X-XSRF-TOKEN", token.getValue());
      return request;
    };
  }

  /** Spring Session keeps the session in the database; the browser only holds this cookie. */
  private Cookie login() throws Exception {
    return mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID))
        .andExpect(status().isOk())
        .andReturn()
        .getResponse()
        .getCookie("SESSION");
  }

  @Test
  void unauthenticatedGetSetsCsrfCookie() throws Exception {
    mvc.perform(get("/api/v1/auth/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(cookie().exists("XSRF-TOKEN"));
  }

  @Test
  void anonymousRequestCreatesNoSession() throws Exception {
    long before = jdbc.sql("select count(*) from spring_session").query(Long.class).single();
    // Asserted on the table: MockMvc itself sets a SESSION cookie even when no session is stored.
    mvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
    assertThat(jdbc.sql("select count(*) from spring_session").query(Long.class).single())
        .isEqualTo(before);
  }

  @Test
  void apiWithoutSessionIs401NotRedirect() throws Exception {
    mvc.perform(get("/api/v1/anything"))
        .andExpect(status().isUnauthorized())
        .andExpect(header().doesNotExist("Location"));
  }

  @Test
  void loginWithoutCsrfIs403() throws Exception {
    mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(VALID))
        .andExpect(status().isForbidden());
  }

  @Test
  void loginThenMe() throws Exception {
    var session = login();
    mvc.perform(get("/api/v1/auth/me").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value("owner"));
  }

  @Test
  void loginReturnsUsername() throws Exception {
    mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value("owner"));
  }

  @Test
  void wrongPasswordIs401ProblemDetail() throws Exception {
    mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"username":"owner","password":"wrong"}\
                    """))
        .andExpect(status().isUnauthorized())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  @Test
  void blankUsernameIs400WithFieldError() throws Exception {
    mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"username":"","password":"x"}\
                    """))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors[0].field").value("username"));
  }

  @Test
  void logoutEndsSession() throws Exception {
    var session = login();
    mvc.perform(post("/api/v1/auth/logout").with(realCsrf()).cookie(session))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/auth/me").cookie(session)).andExpect(status().isUnauthorized());
  }

  @Test
  void sessionStoredInDatabase() throws Exception {
    login();
    assertThat(
            jdbc.sql("select count(*) from spring_session where principal_name = 'owner'")
                .query(Long.class)
                .single())
        .isPositive();
  }
}

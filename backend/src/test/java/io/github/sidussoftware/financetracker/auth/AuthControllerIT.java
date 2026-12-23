package io.github.sidussoftware.financetracker.auth;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static io.github.sidussoftware.financetracker.TestLogin.realCsrf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.FinanceTrackerApplication;
import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.jdbc.autoconfigure.JdbcConnectionDetails;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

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
  @Autowired JdbcConnectionDetails database;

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
    var session = login(mvc);
    mvc.perform(get("/api/v1/auth/me").cookie(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value("owner"));
  }

  @Test
  void loginReturnsUsername() throws Exception {
    mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf(mvc))
                .contentType(MediaType.APPLICATION_JSON)
                .content(VALID))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value("owner"));
  }

  @Test
  void wrongPasswordIs401ProblemDetail() throws Exception {
    mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf(mvc))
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
                .with(realCsrf(mvc))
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
    var session = login(mvc);
    mvc.perform(post("/api/v1/auth/logout").with(realCsrf(mvc)).cookie(session))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/auth/me").cookie(session)).andExpect(status().isUnauthorized());
  }

  @Test
  void sessionSurvivesARestartButNotAPasswordChange() throws Exception {
    var session = login(mvc);
    assertThat(meAfterRestart(session)).isEqualTo(200);
    var newHash = "{bcrypt}" + new BCryptPasswordEncoder(4).encode("new-password");
    assertThat(meAfterRestart(session, "--app.owner.password-hash=" + newHash)).isEqualTo(401);
  }

  /** A second instance of the app on the same database, as after a deploy. */
  private int meAfterRestart(Cookie session, String... changes) throws Exception {
    var args =
        Stream.concat(
            Stream.of(
                "--server.port=0",
                "--spring.docker.compose.enabled=false",
                "--spring.datasource.url=" + database.getJdbcUrl(),
                "--spring.datasource.username=" + database.getUsername(),
                "--spring.datasource.password=" + database.getPassword()),
            Stream.of(changes));
    try (var app =
            new SpringApplicationBuilder(FinanceTrackerApplication.class)
                .profiles("test")
                .run(args.toArray(String[]::new));
        var http = HttpClient.newHttpClient()) {
      var me = "http://localhost:%s/api/v1/auth/me";
      var request =
          HttpRequest.newBuilder(
                  URI.create(me.formatted(app.getEnvironment().getProperty("local.server.port"))))
              .header("Cookie", "SESSION=" + session.getValue())
              .build();
      return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
  }

  @Test
  void sessionStoredInDatabase() throws Exception {
    var id = new String(Base64.getDecoder().decode(login(mvc).getValue()), StandardCharsets.UTF_8);
    assertThat(
            jdbc.sql("select count(*) from spring_session where session_id = ?")
                .param(id)
                .query(Long.class)
                .single())
        .isEqualTo(1);
  }
}

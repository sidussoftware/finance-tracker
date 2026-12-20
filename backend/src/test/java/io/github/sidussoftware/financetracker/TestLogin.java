package io.github.sidussoftware.financetracker;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Logs in through the real CSRF flow, as the SPA does (owner from application-test.yml). */
public final class TestLogin {

  private TestLogin() {}

  /**
   * The CSRF token the way the SPA gets it: the XSRF-TOKEN cookie from any API response, sent back
   * in the header. (Spring Security Test's csrf() would switch the app to session-stored tokens for
   * the rest of the test run, so it is not used here.)
   */
  public static RequestPostProcessor realCsrf(MockMvc mvc) throws Exception {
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
  public static Cookie login(MockMvc mvc) throws Exception {
    return mvc.perform(
            post("/api/v1/auth/login")
                .with(realCsrf(mvc))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"username":"owner","password":"test-password"}\
                    """))
        .andExpect(status().isOk())
        .andReturn()
        .getResponse()
        .getCookie("SESSION");
  }
}

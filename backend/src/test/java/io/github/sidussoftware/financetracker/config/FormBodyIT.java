package io.github.sidussoftware.financetracker.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.TestcontainersConfiguration;
import jakarta.servlet.MultipartConfigElement;
import jakarta.servlet.ServletInputStream;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class FormBodyIT {

  @Autowired MockMvc mvc;
  @Autowired ObjectProvider<MultipartConfigElement> uploads;

  /** Spring's form filter reads the whole body into memory, whatever its size, before the login. */
  @ParameterizedTest
  @ValueSource(strings = {"PUT", "PATCH", "DELETE"})
  void anonymousFormBodyIsNotRead(String method) throws Exception {
    var read = new AtomicBoolean();
    mvc.perform(
            servletContext -> {
              var request =
                  new MockHttpServletRequest(servletContext, method, "/api/v1/positions") {
                    @Override
                    public ServletInputStream getInputStream() {
                      read.set(true);
                      return super.getInputStream();
                    }
                  };
              request.setContentType(MediaType.APPLICATION_FORM_URLENCODED_VALUE);
              request.setContent("a=b".getBytes());
              return request;
            })
        .andExpect(status().isForbidden()); // no CSRF token
    assertThat(read).isFalse();
  }

  /**
   * Without this configuration the server never parses an upload, which it did before the login.
   */
  @Test
  void uploadsAreOff() {
    assertThat(uploads.getIfAvailable()).isNull();
  }
}

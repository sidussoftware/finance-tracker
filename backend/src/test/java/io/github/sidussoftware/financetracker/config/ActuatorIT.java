package io.github.sidussoftware.financetracker.config;

import static io.github.sidussoftware.financetracker.TestLogin.login;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.sidussoftware.financetracker.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

/** A setting that exposes more of the actuator must not make it public. */
@IntegrationTest(properties = "management.endpoints.web.exposure.include=*")
class ActuatorIT {

  @Autowired MockMvc mvc;

  @Test
  void onlyHealthIsPublic() throws Exception {
    mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    mvc.perform(get("/actuator")).andExpect(status().isUnauthorized());
    mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
    mvc.perform(get("/actuator/env").cookie(login(mvc))).andExpect(status().isOk());
  }
}

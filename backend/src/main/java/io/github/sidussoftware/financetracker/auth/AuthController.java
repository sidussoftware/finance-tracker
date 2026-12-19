package io.github.sidussoftware.financetracker.auth;

import io.github.sidussoftware.financetracker.auth.dto.CurrentUserResponse;
import io.github.sidussoftware.financetracker.auth.dto.LoginRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** JSON login for the SPA; logout is Spring Security's logout filter (SecurityConfig). */
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

  private final AuthenticationManager authenticationManager;
  private final SecurityContextHolderStrategy contextHolder =
      SecurityContextHolder.getContextHolderStrategy();
  private final SecurityContextRepository contextRepository =
      new HttpSessionSecurityContextRepository();
  private final SessionAuthenticationStrategy sessionFixation =
      new ChangeSessionIdAuthenticationStrategy();

  AuthController(AuthenticationManager authenticationManager) {
    this.authenticationManager = authenticationManager;
  }

  @PostMapping("/login")
  CurrentUserResponse login(
      @Valid @RequestBody LoginRequest login,
      HttpServletRequest request,
      HttpServletResponse response) {
    Authentication authentication =
        authenticationManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(
                login.username(), login.password()));
    sessionFixation.onAuthentication(authentication, request, response);
    var context = contextHolder.createEmptyContext();
    context.setAuthentication(authentication);
    contextHolder.setContext(context);
    contextRepository.saveContext(context, request, response);
    return new CurrentUserResponse(authentication.getName());
  }

  @GetMapping("/me")
  CurrentUserResponse me(Authentication authentication) {
    return new CurrentUserResponse(authentication.getName());
  }
}

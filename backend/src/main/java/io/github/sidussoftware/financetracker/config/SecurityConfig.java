package io.github.sidussoftware.financetracker.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

@Configuration
class SecurityConfig {

  @Bean
  SecurityFilterChain securityFilterChain(
      HttpSecurity http, SecurityContextRepository contextRepository) throws Exception {
    return http.securityContext(context -> context.securityContextRepository(contextRepository))
        .authorizeHttpRequests(auth ->
            auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/login")
                .permitAll()
                .requestMatchers("/api/**")
                .authenticated()
                // heapdump, env, ...: whatever a setting exposes
                .requestMatchers(EndpointRequest.toAnyEndpoint().excluding("health"))
                .authenticated()
                // app shell, static files, /actuator/health: they hold no data
                .anyRequest()
                .permitAll())
        .csrf(csrf -> csrf.spa())
        // the SPA redirects by itself; a saved request would write a session row per anonymous hit
        .requestCache(cache -> cache.disable())
        .exceptionHandling(
            e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
        .logout(logout ->
            logout
                .logoutUrl("/api/v1/auth/logout")
                .logoutSuccessHandler(
                    new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
        .build();
  }

  /**
   * Keeps the login in the session under a name made from the password hash: once the password
   * changes, no older session holds a login any more.
   */
  @Bean
  SecurityContextRepository securityContextRepository(AppProperties properties)
      throws NoSuchAlgorithmException {
    var digest =
        MessageDigest.getInstance("SHA-256")
            .digest(properties.owner().passwordHash().getBytes(StandardCharsets.UTF_8));
    var repository = new HttpSessionSecurityContextRepository();
    repository.setSpringSecurityContextKey("LOGIN_" + HexFormat.of().formatHex(digest));
    return repository;
  }

  @Bean
  UserDetailsService userDetailsService(AppProperties properties) {
    return new InMemoryUserDetailsManager(
        User.withUsername(properties.owner().username())
            .password(properties.owner().passwordHash())
            .build());
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();
  }

  @Bean
  AuthenticationManager authenticationManager(
      UserDetailsService userDetailsService, PasswordEncoder passwordEncoder) {
    var provider = new DaoAuthenticationProvider(userDetailsService);
    provider.setPasswordEncoder(passwordEncoder);
    return new ProviderManager(provider);
  }
}

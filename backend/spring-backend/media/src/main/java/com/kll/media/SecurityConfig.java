package com.kll.media;

import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import jakarta.servlet.DispatcherType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
  private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(SecurityConfig.class);
  @Bean JwtDecoder decoder(@Value("${KLL_JWT_ACCESS_SECRET:}") String secret) {
    if (secret.length() < 32) throw new IllegalStateException("KLL_JWT_ACCESS_SECRET must contain at least 32 characters.");
    return NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"))
        .macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256).build();
  }
  @Bean JwtAuthenticationConverter converter() {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
      Object value = jwt.getClaims().get("roles");
      if (!(value instanceof List<?> roles)) return List.of();
      return roles.stream().filter(String.class::isInstance).map(String.class::cast)
          .map(role -> (org.springframework.security.core.GrantedAuthority)new SimpleGrantedAuthority("ROLE_" + role)).toList();
    });
    return converter;
  }
  @Bean SecurityFilterChain security(HttpSecurity http, JwtAuthenticationConverter converter) throws Exception {
    return http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(auth -> auth
        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
        .requestMatchers("/actuator/health/**", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**").permitAll()
        .requestMatchers("/api/v1/media/customer-photo").permitAll()
        .requestMatchers("/api/v1/media/public/**").permitAll()
        .requestMatchers("/api/v1/admin/media/**", "/api/v1/media", "/api/v1/media/**").hasAnyRole("CONTENT_MANAGER", "ADMIN", "SUPER_ADMIN")
        .anyRequest().denyAll())
        .exceptionHandling(errors -> errors.accessDeniedHandler((request,response,error) -> {
          var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
          LOG.warn("Media access denied: {} {}, principal={}, authorities={}", request.getMethod(), request.getRequestURI(), auth == null ? "anonymous" : auth.getName(), auth == null ? "[]" : auth.getAuthorities());
          response.setStatus(org.springframework.http.HttpStatus.FORBIDDEN.value());
        }))
        .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(converter))).build();
  }
}

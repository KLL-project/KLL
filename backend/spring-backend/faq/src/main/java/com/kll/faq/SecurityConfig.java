package com.kll.faq;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.http.HttpMethod;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import java.util.List;
import java.util.stream.Collectors;

@Configuration
class SecurityConfig {
  @Bean JwtDecoder jwtDecoder(@Value("${KLL_JWT_ACCESS_SECRET:}") String secret) {
    if (secret.length() < 32) throw new IllegalStateException("KLL_JWT_ACCESS_SECRET must contain at least 32 characters.");
    return NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256")).macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256).build();
  }
  @Bean JwtAuthenticationConverter jwtAuthenticationConverter() {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
      Object value = jwt.getClaims().get("roles");
      if (!(value instanceof List<?> roles)) return List.of();
      return roles.stream().filter(String.class::isInstance).map(String.class::cast)
          .map(role -> new SimpleGrantedAuthority("ROLE_" + role)).collect(Collectors.toList());
    });
    return converter;
  }
  @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
    return http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(a -> a.requestMatchers("/actuator/health/**", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**").permitAll().requestMatchers(HttpMethod.GET, "/api/v1/faqs/**").permitAll().requestMatchers("/api/v1/admin/faqs/**", "/api/v1/faqs/**").hasAnyRole("CONTENT_MANAGER", "ADMIN", "SUPER_ADMIN").anyRequest().denyAll()).oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))).build();
  }
}

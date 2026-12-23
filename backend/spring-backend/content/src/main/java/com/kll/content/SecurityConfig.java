package com.kll.content;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.Collectors;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
  @Bean JwtDecoder jwtDecoder(@Value("${KLL_JWT_ACCESS_SECRET:}") String secret) {
    if (secret.length() < 32) throw new IllegalStateException("KLL_JWT_ACCESS_SECRET must contain at least 32 characters.");
    return NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256")).macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256).build();
  }
  @Bean JwtAuthenticationConverter jwtAuthenticationConverter() {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
      Object roles = jwt.getClaims().get("roles");
      if (!(roles instanceof List<?> list)) return List.of();
      return list.stream().filter(String.class::isInstance).map(String.class::cast).map(r -> new SimpleGrantedAuthority("ROLE_" + r)).collect(Collectors.toList());
    });
    return converter;
  }
  @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
    return http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(a -> a
        .requestMatchers("/actuator/health/**", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**").permitAll()
        .requestMatchers(HttpMethod.GET, "/api/v1/blogs/**", "/api/v1/services/**", "/api/v1/pages/**").permitAll()
        .requestMatchers("/api/v1/admin/**", "/api/v1/blogs/**", "/api/v1/services/**", "/api/v1/pages/**").hasAnyRole("CONTENT_MANAGER", "ADMIN", "SUPER_ADMIN")
        .anyRequest().denyAll()).oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(jwtAuthenticationConverter()))).build();
  }
}

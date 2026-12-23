package com.kll.identity;

import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
class SecurityConfig {
  @Bean JwtDecoder jwtDecoder(@Value("${KLL_JWT_ACCESS_SECRET:}") String secret) {
    if (secret.length() < 32) throw new IllegalStateException("KLL_JWT_ACCESS_SECRET must contain at least 32 characters.");
    return NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"))
        .macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256).build();
  }
  @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }
  @Bean JwtAuthenticationConverter jwtAuthenticationConverter(AdminUserRepository users, UserRoleRepository assignments, RoleRepository roles) {
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> currentAuthorities(jwt, users, assignments, roles));
    return converter;
  }
  private static List<GrantedAuthority> currentAuthorities(Jwt jwt, AdminUserRepository users, UserRoleRepository assignments, RoleRepository roles) {
    var user = users.findById(jwt.getSubject()).filter(item -> item.active)
        .orElseThrow(() -> new InvalidBearerTokenException("Administrator account is inactive or missing."));
    var result=assignments.findByUserId(user.id).stream().map(link -> roles.findById(link.roleId).orElse(null))
        .filter(java.util.Objects::nonNull).map(role -> (GrantedAuthority)new SimpleGrantedAuthority("ROLE_" + role.name)).toList();
    if(result.isEmpty()) throw new InvalidBearerTokenException("Administrator role required.");
    return result;
  }
  @Bean SecurityFilterChain security(HttpSecurity http, JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
    return http.csrf(csrf -> csrf.disable()).sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a -> a.requestMatchers("/actuator/health/**", "/actuator/info", "/v3/api-docs/**", "/swagger-ui/**").permitAll()
            .requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout").permitAll()
            .requestMatchers("/api/v1/auth/me", "/api/v1/auth/password").authenticated().requestMatchers("/api/v1/admin/**").hasRole("SUPER_ADMIN").anyRequest().denyAll())
        .exceptionHandling(errors -> errors.authenticationEntryPoint((request,response,exception)->writeError(response,401,
              request.getHeader("Authorization")==null ? "Authentication required." : "Invalid or expired access token."))
            .accessDeniedHandler((request,response,exception)->writeError(response,403,"SUPER_ADMIN role required.")))
        .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter))).build();
  }
  private static void writeError(jakarta.servlet.http.HttpServletResponse response,int status,String message) throws java.io.IOException {
    response.setStatus(status);response.setContentType("application/json");response.setCharacterEncoding("UTF-8");
    response.getWriter().write("{\"error\":\""+message.replace("\\","\\\\").replace("\"","\\\"")+"\"}");
  }
}

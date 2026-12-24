package com.kll.enquiry;

import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;

@Configuration
class SecurityConfig {
  @Bean JwtDecoder jwtDecoder(@Value("${KLL_JWT_ACCESS_SECRET:}") String secret) {
    if(secret.length()<32) throw new IllegalStateException("KLL_JWT_ACCESS_SECRET must contain at least 32 characters.");
    return NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"))
        .macAlgorithm(org.springframework.security.oauth2.jose.jws.MacAlgorithm.HS256).build();
  }
  @Bean JwtAuthenticationConverter jwtAuthenticationConverter() {
    var converter=new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt->{
      Object claims=jwt.getClaims().get("roles");
      if(!(claims instanceof List<?> names)) return List.<GrantedAuthority>of();
      return names.stream().filter(String.class::isInstance).map(String.class::cast)
          .map(name->(GrantedAuthority)new SimpleGrantedAuthority("ROLE_"+name)).toList();
    });
    return converter;
  }
  @Bean SecurityFilterChain security(HttpSecurity http,JwtAuthenticationConverter converter)throws Exception {
    return http.csrf(csrf->csrf.disable()).sessionManagement(session->session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a->a.requestMatchers("/actuator/health/**","/actuator/info","/v3/api-docs/**","/swagger-ui/**","/error").permitAll()
            .requestMatchers(HttpMethod.POST,"/api/v1/enquiries").permitAll()
            .requestMatchers("/api/v1/enquiries","/api/v1/enquiries/**").hasAnyRole("ENQUIRY_MANAGER","ADMIN","SUPER_ADMIN").anyRequest().denyAll())
        .exceptionHandling(errors->errors.authenticationEntryPoint((request,response,exception)->writeError(response,401,request.getHeader("Authorization")==null?"Authentication required.":"Invalid or expired access token."))
            .accessDeniedHandler((request,response,exception)->writeError(response,403,"ENQUIRY_MANAGER role required.")))
        .oauth2ResourceServer(oauth->oauth.jwt(jwt->jwt.jwtAuthenticationConverter(converter))).build();
  }
  private static void writeError(jakarta.servlet.http.HttpServletResponse response,int status,String message)throws java.io.IOException {
    response.setStatus(status);response.setContentType("application/json");response.setCharacterEncoding("UTF-8");response.getWriter().write("{\"error\":\""+message+"\"}");
  }
}

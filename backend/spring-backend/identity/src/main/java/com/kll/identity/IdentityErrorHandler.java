package com.kll.identity;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class IdentityErrorHandler {
  @ExceptionHandler(ResponseStatusException.class)
  public ResponseEntity<Map<String,String>> status(ResponseStatusException error) {
    return ResponseEntity.status(error.getStatusCode()).body(Map.of("error", error.getReason()==null ? "Request failed." : error.getReason()));
  }
  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<Map<String,String>> invalid(MethodArgumentNotValidException error, WebRequest request) {
    String path=request.getDescription(false);
    String message=path.contains("/auth/login") ? "Enter a valid email and password." :
        path.contains("/admin/users") ? "Invalid user, password, or role." : "Invalid request.";
    return ResponseEntity.badRequest().body(Map.of("error",message));
  }
  @ExceptionHandler(DataIntegrityViolationException.class)
  public ResponseEntity<Map<String,String>> duplicate(DataIntegrityViolationException error) {
    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error","The requested record conflicts with existing data."));
  }
}

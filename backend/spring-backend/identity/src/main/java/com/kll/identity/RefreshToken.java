package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity @Table(name="RefreshToken")
public class RefreshToken {
  @Id public String id;
  public String userId;
  public String tokenHash;
  public LocalDateTime expiresAt;
  public LocalDateTime revokedAt;
  public LocalDateTime createdAt;
}

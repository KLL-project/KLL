package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity @Table(name="admin_users")
public class AdminUser {
  @Id public String id;
  public String email;
  public String displayName;
  public String passwordHash;
  public boolean active;
  public LocalDateTime createdAt;
  public LocalDateTime updatedAt;
}

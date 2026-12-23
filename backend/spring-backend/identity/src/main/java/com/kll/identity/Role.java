package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity @Table(name="Role")
public class Role {
  @Id public String id;
  public String name;
  public LocalDateTime createdAt;
}

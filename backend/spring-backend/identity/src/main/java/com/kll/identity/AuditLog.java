package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.time.LocalDateTime;

@Entity @Table(name="AuditLog")
public class AuditLog {
  @Id public String id;
  public String actorId;
  public String action;
  public String entity;
  public String entityId;
  @Column(columnDefinition="json") public String detail;
  public LocalDateTime createdAt;
}

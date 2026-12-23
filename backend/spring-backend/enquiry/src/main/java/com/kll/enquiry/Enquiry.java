package com.kll.enquiry;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import jakarta.persistence.Index;
import java.time.LocalDateTime;

@Entity @Table(name="Enquiry",indexes={@Index(name="status_createdAt",columnList="status,createdAt"),@Index(name="email",columnList="email"),@Index(name="phone",columnList="phone")})
public class Enquiry {
  @Id public String id;
  public String reference;
  public String name;
  public String phone;
  public String email;
  public String service;
  @Column(columnDefinition="text") public String message;
  public String source;
  public String status;
  public String assignedTo;
  @Column(columnDefinition="text") public String notes;
  public LocalDateTime createdAt;
  public LocalDateTime updatedAt;
}

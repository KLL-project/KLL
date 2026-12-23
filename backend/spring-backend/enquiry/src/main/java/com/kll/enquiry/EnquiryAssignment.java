package com.kll.enquiry;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity @Table(name="EnquiryAssignment")
public class EnquiryAssignment {
  @Id public String id;
  public String enquiryId;
  public String assignedTo;
  public LocalDateTime assignedAt;
}

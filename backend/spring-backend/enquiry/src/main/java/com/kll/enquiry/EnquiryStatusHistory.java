package com.kll.enquiry;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity @Table(name="EnquiryStatusHistory")
public class EnquiryStatusHistory {
  @Id public String id;
  public String enquiryId;
  public String oldStatus;
  public String newStatus;
  public String changedBy;
  public LocalDateTime createdAt;
}

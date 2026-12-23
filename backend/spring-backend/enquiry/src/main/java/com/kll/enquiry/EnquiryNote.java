package com.kll.enquiry;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.time.LocalDateTime;

@Entity @Table(name="EnquiryNote")
public class EnquiryNote {
  @Id public String id;
  public String enquiryId;
  public String authorId;
  @Column(columnDefinition="text") public String note;
  public LocalDateTime createdAt;
}

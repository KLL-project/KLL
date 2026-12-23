package com.kll.faq;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "Faq")
public class FaqEntity {
  @Id public String id;
  public String sourceKey;
  public int sourceIndex;
  public String categorySlug;
  public String categoryName;
  public String sourceHeading;
  public String question;
  public String answer;
  public boolean published;
  public int sortOrder;
  public LocalDateTime createdAt;
  public LocalDateTime updatedAt;
}

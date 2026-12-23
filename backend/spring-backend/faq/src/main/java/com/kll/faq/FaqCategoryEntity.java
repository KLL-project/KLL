package com.kll.faq;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "FaqCategory")
public class FaqCategoryEntity {
  @Id public String id;
  public String slug;
  public String name;
  public String pageSlug;
  public int sortOrder;
  public boolean active;
}

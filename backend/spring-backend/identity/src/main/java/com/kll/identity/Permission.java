package com.kll.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;

@Entity @Table(name="Permission")
public class Permission {
  @Id public String id;
  @Column(name="`key`") public String key;
  public String description;
}

package com.kll.emi;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "EmiProfile")
public class EmiProfileEntity {
  @Id public String id;
  public String slug;
  public String name;
  public double minRate;
  public double maxRate;
  public double defaultRate;
  public int minTenureYears;
  public int maxTenureYears;
  @Column(precision = 18, scale = 2) public BigDecimal maxAmount;
  public boolean active;
}

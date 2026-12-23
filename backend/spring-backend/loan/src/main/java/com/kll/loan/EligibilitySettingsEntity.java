package com.kll.loan;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "EligibilitySettings")
public class EligibilitySettingsEntity {
  @Id public String id;
  public double maxFoirPercent;
  public int salariedMaxAge;
  public int businessMaxAge;
  public double defaultInterestRate;
  public int maxTenureYears;
  public int salariedMaturityAge;
  public int businessMaturityAge;
  public boolean active;
  public LocalDateTime updatedAt;

  public EligibilityCalculator.Policy policy() { return new EligibilityCalculator.Policy(maxFoirPercent, salariedMaxAge, businessMaxAge, defaultInterestRate, maxTenureYears, salariedMaturityAge, businessMaturityAge); }
}

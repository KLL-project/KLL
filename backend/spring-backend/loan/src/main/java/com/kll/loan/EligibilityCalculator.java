package com.kll.loan;

import java.math.BigDecimal;

public class EligibilityCalculator {
  public static final String DISCLAIMER = "This is a preliminary eligibility estimate and does not guarantee loan approval. Final eligibility is subject to lender policies, credit assessment, documentation, and property verification.";

  public Result calculate(Input input) {
    return calculate(input, new Policy(60, 60, 70, 8.5, 30, 60, 70));
  }

  public Result calculate(Input input, Policy policy) {
    int maxAge = input.incomeType().equals("Salaried") ? policy.salariedMaxAge() : policy.businessMaxAge();
    int maturityAge = input.incomeType().equals("Salaried") ? policy.salariedMaturityAge() : policy.businessMaturityAge();
    if (input.age() > maxAge) throw new IllegalArgumentException("Age must be between 18 and " + maxAge + " for this income type.");
    double foir = policy.maxFoirPercent();
    double defaultRate = policy.defaultInterestRate();
    int maxTenure = policy.maxTenureYears();
    double eligibleEmi = input.monthlyIncome() * foir / 100.0 - input.obligations();
    double years = Math.min(input.tenureYears() == null ? maxTenure : input.tenureYears(), Math.min(maxTenure, maturityAge - input.age()));
    double rate = input.interestRate() == null ? defaultRate : input.interestRate();
    if (eligibleEmi <= 0 || years <= 0) return new Result(false, Math.max(eligibleEmi, 0), 0, new Assumptions(foir, 0, rate, maturityAge), DISCLAIMER);
    double perLakh = EmiMath.payment(100_000.0, rate, (int)Math.round(years * 12));
    long amount = (long)Math.floor(eligibleEmi / perLakh * 100_000.0);
    return new Result(true, eligibleEmi, Math.max(amount, 0), new Assumptions(foir, years, rate, maturityAge), DISCLAIMER);
  }

  public record Input(String incomeType, int age, double monthlyIncome, double obligations, Double interestRate, Double tenureYears) {}
  public record Policy(double maxFoirPercent, int salariedMaxAge, int businessMaxAge, double defaultInterestRate, int maxTenureYears, int salariedMaturityAge, int businessMaturityAge) {}
  public record Assumptions(double foirPercent, double tenureYears, double interestRate, int maturityAge) {}
  public record Result(boolean eligible, double eligibleEmi, long estimatedLoanAmount, Assumptions assumptions, String disclaimer) {}
}

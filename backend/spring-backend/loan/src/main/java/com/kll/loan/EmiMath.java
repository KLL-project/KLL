package com.kll.loan;

public final class EmiMath {
  private EmiMath() {}
  public static double payment(double principal, double annualRate, int months) {
    if (principal <= 0 || months <= 0 || annualRate < 0) throw new IllegalArgumentException("Principal, rate and term are invalid.");
    if (annualRate == 0) return principal / months;
    double monthly = annualRate / 1200.0;
    double factor = Math.pow(1 + monthly, months);
    return principal * monthly * factor / (factor - 1);
  }
}

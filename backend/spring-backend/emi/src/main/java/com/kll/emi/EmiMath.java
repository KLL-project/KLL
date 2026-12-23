package com.kll.emi;

public final class EmiMath {
  private EmiMath() {}
  public static double payment(double principal, double annualRate, int months) {
    if (principal <= 0 || annualRate < 0 || months <= 0) throw new IllegalArgumentException("Principal, interest rate and tenure are invalid.");
    if (annualRate == 0) return principal / months;
    double monthlyRate = annualRate / 1200.0;
    double factor = Math.pow(1 + monthlyRate, months);
    return principal * monthlyRate * factor / (factor - 1);
  }
}

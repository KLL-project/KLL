package com.kll.loan;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class EligibilityCalculatorTest {
  private final EligibilityCalculator calculator = new EligibilityCalculator();

  @Test void calculatesSalariedEstimateWithBackendDefaults() {
    var result = calculator.calculate(new EligibilityCalculator.Input("Salaried", 35, 100_000, 10_000, null, null));
    assertTrue(result.eligible());
    assertEquals(50_000, result.eligibleEmi());
    assertEquals(6_209_428, result.estimatedLoanAmount());
    assertEquals(8.5, result.assumptions().interestRate());
    assertTrue(result.disclaimer().contains("does not guarantee"));
  }

  @Test void returnsZeroWhenObligationsExceedAvailableEmi() {
    var result = calculator.calculate(new EligibilityCalculator.Input("Business", 40, 10_000, 10_000, null, null));
    assertFalse(result.eligible());
    assertEquals(0, result.eligibleEmi());
    assertEquals(0, result.estimatedLoanAmount());
  }

  @Test void rejectsAgeAboveIncomeTypeLimit() {
    assertThrows(IllegalArgumentException.class, () -> calculator.calculate(new EligibilityCalculator.Input("Salaried", 61, 100_000, 0, null, null)));
  }
}

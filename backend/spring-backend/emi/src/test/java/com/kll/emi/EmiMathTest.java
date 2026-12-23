package com.kll.emi;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class EmiMathTest {
  @Test void zeroRateIsPrincipalDividedByMonths() { assertEquals(1000.0, EmiMath.payment(12000, 0, 12)); }
  @Test void reducingBalanceHomeLoanMatchesReference() { assertEquals(805.0, EmiMath.payment(100000, 8.5, 300), 1.0); }
  @Test void rejectsInvalidPrincipalAndTerm() { assertThrows(IllegalArgumentException.class, () -> EmiMath.payment(0, 8.5, 12)); }
}

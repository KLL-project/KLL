package com.kll.emi;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/emi")
public class EmiController {
  private static final Limits FALLBACK = new Limits(5, 30, 8.5, 1, 30, 200_000_000.0);
  private final EmiProfileRepository profiles;

  public EmiController(EmiProfileRepository profiles) { this.profiles = profiles; }

  @GetMapping("/settings")
  public Settings settings() { return new Settings(profiles.findByActiveTrue(), FALLBACK); }

  @PostMapping("/calculate")
  public Result calculate(@Valid @RequestBody Request input) {
    var limits = profiles.findBySlugAndActiveTrue(input.loanType()).map(p -> new Limits(p.minRate, p.maxRate, p.defaultRate, p.minTenureYears, p.maxTenureYears, p.maxAmount.doubleValue())).orElse(FALLBACK);
    if (input.amount().compareTo(BigDecimal.valueOf(limits.maxAmount())) > 0 || input.interestRate() < limits.minRate() || input.interestRate() > limits.maxRate() || input.tenureYears() < limits.minTenureYears() || input.tenureYears() > limits.maxTenureYears()) throw new IllegalArgumentException("Values exceed the selected loan calculator limits.");
    int months = (int)Math.round(input.tenureYears() * 12);
    double principal = input.amount().doubleValue();
    double monthly = EmiMath.payment(principal, input.interestRate(), months);
    double total = monthly * months;
    return new Result(monthly, input.amount(), total - principal, total);
  }

  @ExceptionHandler(IllegalArgumentException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ErrorResponse badRequest(IllegalArgumentException error) { return new ErrorResponse(error.getMessage()); }

  public record Request(@NotBlank @Size(max=100) String loanType, @NotNull @Positive BigDecimal amount, @DecimalMin("0.0") @DecimalMax("60.0") double interestRate, @Positive double tenureYears) {
    public Request { if (loanType == null || loanType.isBlank()) loanType = "home-loan"; }
  }
  public record Limits(double minRate, double maxRate, double defaultRate, int minTenureYears, int maxTenureYears, double maxAmount) {}
  public record Settings(List<EmiProfileEntity> profiles, Limits defaults) {}
  public record Result(double monthlyEmi, BigDecimal principal, double totalInterest, double totalRepayment) {}
  public record ErrorResponse(String error) {}
}

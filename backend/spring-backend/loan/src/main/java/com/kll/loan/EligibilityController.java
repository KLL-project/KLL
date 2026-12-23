package com.kll.loan;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;

@RestController
@RequestMapping("/api/v1/eligibility")
public class EligibilityController {
  private final EligibilityCalculator calculator = new EligibilityCalculator();
  private final EligibilitySettingsRepository settingsRepository;
  public EligibilityController(EligibilitySettingsRepository settingsRepository) { this.settingsRepository = settingsRepository; }

  @GetMapping("/settings")
  public EligibilityCalculator.Policy settings() { return settingsRepository.findFirstByActiveTrueOrderByUpdatedAtDesc().map(EligibilitySettingsEntity::policy).orElse(new EligibilityCalculator.Policy(60, 60, 70, 8.5, 30, 60, 70)); }

  @PostMapping("/check")
  public EligibilityCalculator.Result check(@Valid @RequestBody EligibilityRequest request) {
    return calculator.calculate(new EligibilityCalculator.Input(request.incomeType(), request.age(), request.monthlyIncome(), request.obligations(), request.interestRate(), request.tenureYears()), settings());
  }

  @ExceptionHandler(IllegalArgumentException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ErrorResponse badRequest(IllegalArgumentException error) { return new ErrorResponse(error.getMessage()); }

  public record EligibilityRequest(@NotNull @Pattern(regexp="Salaried|Business") String incomeType, @Min(18) @Max(100) int age, @Positive double monthlyIncome, @DecimalMin("0.0") double obligations, @DecimalMin("0.0") @DecimalMax("60.0") Double interestRate, @Positive Double tenureYears) {}
  public record ErrorResponse(String error) {}
}

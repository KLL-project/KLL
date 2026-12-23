import { expect, test } from '@playwright/test';

function independentEligibleAmount(income: number, obligations: number, rate: number, months: number) {
  const availableEmi = income * 0.6 - obligations;
  const monthlyRate = rate / 1200;
  const factor = (1 + monthlyRate) ** months;
  const emiPerLakh = 100_000 * monthlyRate * factor / (factor - 1);
  return Math.floor(availableEmi / emiPerLakh * 100_000);
}

test('public eligibility form validates both income types and shows the backend estimate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5500/#/eligibility');
  const calls: Array<Record<string, unknown>> = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/eligibility/check')) calls.push(request.postDataJSON());
  });

  await page.locator('[name="name"]').fill('Browser Check');
  await page.locator('[name="age"]').fill('35');
  await page.locator('[name="netSalary"]').fill('100000');
  await page.locator('[name="obligations"]').fill('10000');
  await page.getByRole('button', { name: 'Check Eligibility' }).click();
  await expect(page.locator('[data-eligibility-status]')).toContainText('Estimated loan amount');
  const salaryAmountText = await page.locator('[data-eligibility-status]').innerText();
  const salaryAmount = Number(salaryAmountText.match(/₹([\d,]+)/)?.[1].replaceAll(',', ''));
  expect(salaryAmount).toBe(independentEligibleAmount(100000, 10000, 8.5, 25 * 12));

  await page.locator('[name="incomeType"]').selectOption('Business');
  await page.locator('[name="age"]').fill('65');
  await page.locator('[name="monthlyIncome"]').fill('200000');
  await page.locator('[name="obligations"]').fill('25000');
  await page.getByRole('button', { name: 'Check Eligibility' }).click();
  await expect(page.locator('[data-eligibility-status]')).toContainText('Estimated loan amount');
  const businessText = await page.locator('[data-eligibility-status]').innerText();
  const businessAmount = Number(businessText.match(/₹([\d,]+)/)?.[1].replaceAll(',', ''));
  expect(businessAmount).toBe(independentEligibleAmount(200000, 25000, 8.5, 5 * 12));
  expect(calls.map((body) => body.incomeType)).toEqual(['Salaried', 'Business']);

  await page.locator('[name="incomeType"]').selectOption('Salaried');
  await page.locator('[name="age"]').fill('61');
  const requestCount = calls.length;
  await page.getByRole('button', { name: 'Check Eligibility' }).click();
  expect(calls).toHaveLength(requestCount);

  await page.locator('[name="incomeType"]').selectOption('Business');
  await page.locator('[name="age"]').fill('71');
  await page.locator('[name="obligations"]').fill('0');
  await page.getByRole('button', { name: 'Check Eligibility' }).click();
  expect(calls).toHaveLength(requestCount);

  await page.locator('[name="age"]').fill('65');
  await page.locator('[name="obligations"]').fill('-1');
  await page.getByRole('button', { name: 'Check Eligibility' }).click();
  expect(calls).toHaveLength(requestCount);
});

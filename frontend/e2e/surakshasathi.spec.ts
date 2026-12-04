import { expect, test } from '@playwright/test';

test.describe('SurakshaSathi End-to-End Flows', () => {
  test('Home screen renders language switcher, 1930 banner, and all 3 modules', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /SurakshaSathi/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Call 1930/i })).toBeVisible();
    // Default Hindi (Devanagari) view
    await expect(page.getByRole('link', { name: /क्या यह स्कैम है/i })).toBeVisible();

    // Switch language to English and verify greeting + English module cards
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('Hello! I will help keep you safe from digital scams.')).toBeVisible();
    await expect(page.getByRole('link', { name: /IS THIS A SCAM/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /I'VE BEEN SCAMMED/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /PRACTISE A SCAM/i })).toBeVisible();
  });

  test('Module A: detects fake KYC scam message', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('link', { name: /IS THIS A SCAM/i }).click();

    await page
      .locator('#scam-message-input')
      .fill('Your bank account will be blocked today. Share your OTP immediately to complete KYC.');
    await page.getByRole('button', { name: /Check Now/i }).click();

    await expect(page.getByText(/This looks like a SCAM/i)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByRole('button', { name: /Replay Voice/i })).toBeVisible();
  });

  test('Module B: immediate 1930 guidance, skip questions, and complaint summary', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('link', { name: /I'VE BEEN SCAMMED/i }).click();

    await expect(page.getByRole('link', { name: 'CALL 1930', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /OPEN CYBERCRIME PORTAL/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Skip/i })).toBeVisible({ timeout: 10_000 });

    // Answer or skip through the collector to reach summary
    for (let i = 0; i < 6; i++) {
      const skipBtn = page.getByRole('button', { name: /Skip/i });
      if ((await skipBtn.count()) > 0 && (await skipBtn.isVisible())) {
        await skipBtn.click();
        await page.waitForTimeout(250);
      }
    }

    await expect(page.getByText(/Your Incident Summary/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Not provided/i).first()).toBeVisible();
  });

  test('Module C: runs Digital Arrest drill, refuses, and shows debrief', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.getByRole('link', { name: /PRACTISE A SCAM/i }).click();

    await page.getByRole('button', { name: /Fake Digital Arrest Call/i }).click();
    await expect(page.getByText(/Simulated Caller/i)).toBeVisible();

    await page.getByRole('button', { name: /Refuse & Hang Up/i }).click();
    await page.getByRole('button', { name: /Finish/i }).click();

    await expect(page.getByText(/Practice Result/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Score:/i)).toBeVisible();
  });
});

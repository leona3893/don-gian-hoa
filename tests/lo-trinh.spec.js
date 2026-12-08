// Lo Trinh Tests
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/lo-trinh/');
});

test('TC-LT-01: mở được trang và có tiêu đề đúng', async ({ page }) => {
  await expect(page).toHaveTitle(/Lộ trình/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bạn đang ở mốc nào?');
});

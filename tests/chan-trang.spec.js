// Chân trang dùng chung: mọi link nội bộ phải mở được, ở cả trang nông lẫn trang sâu.
import { test, expect } from '@playwright/test';

for (const trang of ['/', '/so-sanh/', '/tu-hoc/automation/khi-test-do/', '/gioi-thieu/']) {
  test(`chân trang của ${trang} có đủ mục và link nội bộ đều mở được`, async ({ page, request }) => {
    await page.goto(trang);
    const footer = page.locator('footer');
    for (const ten of ['Thuật ngữ', 'Lộ trình', 'So sánh', 'Sổ tay', 'Tự học', 'Giới thiệu', 'Bảo mật'])
      await expect(footer.getByRole('link', { name: ten, exact: true })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Liên hệ' })).toHaveAttribute('href', 'mailto:letitgodue@gmail.com');

    const links = await footer.locator('a[href]:not([href^="mailto:"])').evaluateAll(as => as.map(a => a.href));
    for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
  });
}

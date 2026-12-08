// Sơ đồ động JOIN (so-do.js) và ô phản hồi cuối bài (phan-hoi.js).
import { test, expect } from '@playwright/test';

const ketQua = page => page.locator('.sd-kq tbody tr');

test.describe('sơ đồ JOIN', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/thuat-ngu/join/');
  });

  test('chạy từng bước: JOIN thường bỏ mất đơn không có vận đơn', async ({ page }) => {
    const soDo = page.locator('.so-do');
    await expect(soDo.getByRole('button', { name: 'JOIN', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(ketQua(page)).toHaveText(['chưa có dòng nào']);

    const buoc = soDo.getByRole('button', { name: /Từng bước/ });
    while (await buoc.isEnabled()) await buoc.click();

    await expect(ketQua(page)).toHaveCount(3);
    await expect(page.locator('.sd-kq')).not.toContainText('DH-1025');
    await expect(page.locator('.sd-don tr.bi-bo')).toContainText('DH-1025');
    await expect(page.locator('.sd-cap')).toContainText('DH-1025 đã biến mất');
  });

  test('LEFT JOIN giữ đơn đó lại với NULL, lọc NULL ra đúng một dòng bug', async ({ page }) => {
    const soDo = page.locator('.so-do');
    const buoc = soDo.getByRole('button', { name: /Từng bước/ });

    await soDo.getByRole('button', { name: 'LEFT JOIN', exact: true }).click();
    await expect(page.locator('.sd-sql')).toContainText('LEFT JOIN van_don');
    while (await buoc.isEnabled()) await buoc.click();
    await expect(ketQua(page)).toHaveCount(4);
    await expect(page.locator('.sd-kq tr.rong')).toHaveText(/DH-1025\s*NULL/);

    await soDo.getByRole('button', { name: 'LEFT JOIN + lọc NULL' }).click();
    await expect(page.locator('.sd-sql')).toContainText('WHERE v.id IS NULL');
    while (await buoc.isEnabled()) await buoc.click();
    await expect(page.locator('.sd-kq caption')).toContainText('1 dòng');
    await expect(page.locator('.sd-kq tr.bug')).toHaveText(/DH-1025/);
  });

  test('nút ▶ tự chạy tới hết rồi trả lại nút Chạy', async ({ page }) => {
    await page.clock.install();
    await page.locator('.sd-chay').click();
    await expect(page.locator('.sd-chay')).toHaveText(/Dừng/);
    await page.clock.runFor(20_000);
    await expect(page.locator('.sd-chay')).toHaveText(/Chạy/);
    await expect(ketQua(page)).toHaveCount(3);
  });

  test('người tắt hiệu ứng chuyển động bấm ▶ thì thấy ngay kết quả', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.locator('.sd-chay').click();
    await expect(ketQua(page)).toHaveCount(3);
    await expect(page.locator('.sd-dem')).toHaveText(/Bước (\d+)\/\1/);
  });
});

test('ô phản hồi gửi lượt bấm và góp ý về đúng URL đã cấu hình', async ({ page }) => {
  // Chặn mọi request tới Apps Script: test không bao giờ được ghi vào Sheet thật.
  // PHAN_HOI_URL trong build.mjs có thể đang trống, khi đó tự gắn ô phản hồi vào trang.
  const URL = 'https://script.google.com/macros/s/test/exec';
  const daGui = [];
  await page.route('https://script.google.com/**', async route => {
    daGui.push(JSON.parse(route.request().postData()));
    await route.fulfill({ body: 'ok' });
  });
  await page.goto('/thuat-ngu/api/');
  if (!(await page.locator('.phan-hoi').count())) {
    await page.locator('.back').evaluate((el, url) => {
      el.insertAdjacentHTML('beforebegin', `<section class="phan-hoi" data-url="${url}">
        <div class="ph-hoi"><p>Bài này có dễ hiểu không?</p><button type="button" data-loai="co">👍 Dễ hiểu</button><button type="button" data-loai="khong">👎 Còn khó</button></div>
        <p class="ph-cam-on">Cảm ơn bạn đã bấm!</p>
        <form class="ph-form" hidden><label><span></span><small>x</small><textarea></textarea></label><button type="submit">Gửi góp ý</button></form>
        <p class="ph-xong">Đã nhận góp ý.</p></section>`);
    }, URL);
    await page.addScriptTag({ url: '/phan-hoi.js' });
  }

  await page.getByRole('button', { name: '👎 Còn khó' }).click();
  await expect(page.getByText('Cảm ơn bạn đã bấm!')).toBeVisible();
  await expect(page.getByRole('button', { name: '👎 Còn khó' })).toBeHidden();

  await page.locator('.ph-form textarea').fill('Chưa hiểu token là gì');
  await page.getByRole('button', { name: 'Gửi góp ý' }).click();
  await expect(page.getByText(/Đã nhận góp ý/)).toBeVisible();

  await expect.poll(() => daGui.length).toBe(2);
  expect(daGui[0]).toEqual({ trang: '/thuat-ngu/api/', loai: 'khong', noiDung: '' });
  expect(daGui[1]).toEqual({ trang: '/thuat-ngu/api/', loai: 'gop-y', noiDung: '[👎] Chưa hiểu token là gì' });
});

// Bấm "Từng bước" tới khung hình cuối.
const denCuoi = async page => {
  const buoc = page.locator('.so-do .sd-buoc');
  while (await buoc.isEnabled()) await buoc.click();
};
const nhan = (page, ten) => page.locator(`.sd-do-thi [data-ref="${ten}"]`);

test('sơ đồ Branch: nhánh chỉ là nhãn, về main thì folder không còn phần của nhánh', async ({ page }) => {
  await page.goto('/thuat-ngu/branch/');
  const buoc = page.locator('.so-do .sd-buoc');

  await buoc.click(); // git switch -c
  await expect(nhan(page, 'them-nut-danh-gia')).toHaveAttribute('data-tro', 'C2');
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'C2');
  await expect(page.locator('.sd-file pre')).toHaveText(/\* them-nut-danh-gia/);

  await buoc.click(); await buoc.click(); // hai commit trên nhánh
  await expect(nhan(page, 'them-nut-danh-gia')).toHaveAttribute('data-tro', 'A2');
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'C2');
  await expect(page.locator('.sd-file')).toContainText('Nút đánh giá');

  await buoc.click(); // git switch main
  await expect(page.locator('.sd-lenh')).toContainText('git switch main');
  await expect(page.locator('.sd-file')).not.toContainText('Nút đánh giá');

  await denCuoi(page);
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'C3');
  await expect(page.locator('.sd-cap a')).toHaveAttribute('href', '../merge/');
});

test('sơ đồ Merge: sửa hai chỗ khác nhau thì Git tự gộp thành commit có hai cha', async ({ page }) => {
  await page.goto('/thuat-ngu/merge/');
  await expect(page.getByRole('button', { name: 'Sửa hai chỗ khác nhau' })).toHaveAttribute('aria-pressed', 'true');

  await page.locator('.so-do .sd-buoc').click();
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'M');
  await expect(page.locator('.sd-do-thi path')).toHaveCount(6); // 4 đường thường + 2 đường vào commit gộp
  await expect(page.locator('.sd-file')).toContainText('Nút đánh giá');
  await expect(page.locator('.sd-file')).toContainText('Sửa chân trang');

  await denCuoi(page);
  await expect(nhan(page, 'them-nut-danh-gia')).toHaveCount(0);
  await expect(page.locator('.sd-do-thi [data-commit="A2"]')).toBeVisible();
});

test('sơ đồ Merge: cùng sửa một dòng thì dừng ở xung đột, commit xong mới gộp', async ({ page }) => {
  await page.goto('/thuat-ngu/merge/');
  await page.getByRole('button', { name: 'Cùng sửa một dòng' }).click();
  const buoc = page.locator('.so-do .sd-buoc');

  await buoc.click();
  await expect(page.locator('.sd-lenh')).toContainText('CONFLICT');
  await expect(page.locator('.sd-file pre')).toContainText('<<<<<<< HEAD');
  await expect(page.locator('.sd-cm.cho')).toBeVisible();
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'C3');

  await denCuoi(page);
  await expect(page.locator('.sd-cm.cho')).toHaveCount(0);
  await expect(nhan(page, 'main')).toHaveAttribute('data-tro', 'M');
  await expect(page.locator('.sd-file pre')).not.toContainText('<<<<<<<');
});

const tram = (page, id) => page.locator(`.sd-ong [data-tram="${id}"]`);

test('sơ đồ CI/CD: test đạt thì tự deploy bản mới', async ({ page }) => {
  await page.goto('/thuat-ngu/ci-cd/');
  await expect(page.getByRole('button', { name: 'Test đạt' })).toHaveAttribute('aria-pressed', 'true');
  await expect(tram(page, 'push')).toHaveClass(/cho/);
  await expect(page.locator('.sd-ban')).toHaveText('v12');

  await page.locator('.so-do .sd-buoc').click();
  await expect(tram(page, 'push')).toHaveClass(/dat/);
  await expect(tram(page, 'checkout')).toHaveClass(/chay/);

  await denCuoi(page);
  for (const id of ['push', 'checkout', 'cai', 'test', 'deploy']) await expect(tram(page, id)).toHaveClass(/dat/);
  await expect(page.locator('.sd-ban')).toHaveText('v13');
});

test('sơ đồ CI/CD: test đỏ thì dừng, bỏ qua deploy, web giữ bản cũ', async ({ page }) => {
  await page.goto('/thuat-ngu/ci-cd/');
  await page.getByRole('button', { name: 'Test đỏ' }).click();
  await denCuoi(page);
  await expect(tram(page, 'test')).toHaveClass(/hong/);
  await expect(tram(page, 'deploy')).toHaveClass(/bo-qua/);
  await expect(tram(page, 'deploy')).toContainText('bỏ qua');
  await expect(page.locator('.sd-ban')).toHaveText('v12');
});

test('sơ đồ CI/CD: flaky test đỏ rồi chạy lại xanh, có link sang Flaky Test', async ({ page }) => {
  await page.goto('/thuat-ngu/ci-cd/');
  await page.getByRole('button', { name: 'Máy tôi chạy được mà' }).click();
  await expect(page.locator('.sd-lenh')).toContainText('56 passed');
  const buoc = page.locator('.so-do .sd-buoc');
  for (let i = 0; i < 4; i++) await buoc.click();
  await expect(page.locator('.sd-lenh')).toContainText('Timeout 5000ms exceeded');
  await expect(tram(page, 'test')).toHaveClass(/hong/);

  await denCuoi(page);
  await expect(tram(page, 'deploy')).toHaveClass(/dat/);
  await expect(page.locator('.sd-cap a')).toHaveAttribute('href', '../flaky-test/');
});

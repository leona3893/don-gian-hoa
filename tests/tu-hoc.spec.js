// Trang tự học: danh sách series, mục lục bài, từng bài có nội dung + điều hướng, trang mở rộng.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const baiCua = series => fs.readdirSync(`noi-dung/tu-hoc/${series}`).filter(f => f.endsWith('.md')).sort()
  .map(f => f.replace(/^\d+-/, '').replace(/\.md$/, ''));
const SERIES = [
  { slug: 'automation', ten: /Automation cho người không giỏi code/ },
  { slug: 'api-sql', ten: /API & SQL cho tester manual/ },
  { slug: 'ai-cho-tester', ten: /AI cho tester/ }
];
const moRong = fs.readdirSync('noi-dung/tu-hoc/mo-rong').filter(f => f.endsWith('.md')).sort()
  .map(f => f.replace(/\.md$/, ''));

for (const s of SERIES) {
  const bai = baiCua(s.slug);

  test(`trang Tự học dẫn tới series ${s.slug}`, async ({ page }) => {
    await page.goto('/tu-hoc/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tự học');
    await page.getByRole('link', { name: s.ten }).click();
    await expect(page).toHaveURL(new RegExp(`/tu-hoc/${s.slug}/$`));
  });

  test(`mục lục series ${s.slug} liệt kê đúng mọi bài theo thứ tự file`, async ({ page }) => {
    await page.goto(`/tu-hoc/${s.slug}/`);
    const hrefs = await page.locator('.muc-luc a').evaluateAll(as => as.map(a => a.getAttribute('href')));
    expect(hrefs).toEqual(bai.map(b => `${b}/`));
  });

  test(`mỗi bài ${s.slug} có tiêu đề, nội dung Markdown đã render, và nút bài trước/sau đúng`, async ({ page }) => {
    for (let i = 0; i < bai.length; i++) {
      await page.goto(`/tu-hoc/${s.slug}/${bai[i]}/`);
      await expect(page.locator('.article h1')).not.toBeEmpty();
      // Markdown đã thành HTML: có bảng/code/đoạn văn, và không còn ký hiệu Markdown thô.
      expect(await page.locator('.md p, .md table, .md pre').count()).toBeGreaterThan(0);
      await expect(page.locator('.md')).not.toContainText(/(^|\n)## |\|---\||```/);
      if (i > 0) await expect(page.locator('.bai-nav a.truoc')).toHaveAttribute('href', `../${bai[i - 1]}/`);
      if (i < bai.length - 1) await expect(page.locator('.bai-nav a.sau')).toHaveAttribute('href', `../${bai[i + 1]}/`);
    }
  });
}

test('mục lục automation có link tới mọi trang mở rộng', async ({ page }) => {
  await page.goto('/tu-hoc/automation/');
  for (const m of moRong) await expect(page.locator(`a[href="../mo-rong/${m}/"]`)).toBeVisible();
});

for (const series of ['api-sql', 'ai-cho-tester']) test(`bài ${series}: mọi link nội bộ (kể cả file dữ liệu tải về) đều mở được`, async ({ page, request }) => {
  const hong = [];
  for (const b of baiCua(series)) {
    await page.goto(`/tu-hoc/${series}/${b}/`);
    const links = await page.locator('.md a[href]').evaluateAll(as => as.map(a => a.href));
    for (const l of links.filter(l => l.startsWith(new URL(page.url()).origin))) {
      if ((await request.get(l)).status() !== 200) hong.push(`${b} → ${l}`);
    }
  }
  expect(hong).toEqual([]);
});

test('đáp án trong bài api-sql giấu sẵn, bấm mới hiện, và code bên trong đã render', async ({ page }) => {
  await page.goto('/tu-hoc/api-sql/sql-cau-select-dau-tien/');
  const dapAn = page.locator('.md details').first();
  await expect(dapAn.locator('pre').first()).toBeHidden();
  await dapAn.locator('summary').click();
  await expect(dapAn.locator('pre').first()).toBeVisible();
  await expect(dapAn.locator('pre').first()).toContainText('SELECT');
});

test('file dữ liệu SQL tải về là văn bản SQL, không phải trang HTML', async ({ request }) => {
  for (const f of ['ngan-hang.sql', 'nhan-su.sql', 'giao-van.sql']) {
    const body = await (await request.get(`/tu-hoc/api-sql/du-lieu/${f}`)).text();
    expect(body, f).toContain('CREATE TABLE');
    expect(body, f).not.toContain('<html');
  }
});

test('bài 2 và bài 3 có khung mở rộng trỏ tới trang mở rộng thật', async ({ page }) => {
  await page.goto('/tu-hoc/automation/ngay-dau-vao-du-an/');
  await page.locator('.mo-rong a', { hasText: 'package.json' }).click();
  await expect(page).toHaveURL(/\/tu-hoc\/mo-rong\/package-json\/$/);
  await expect(page.locator('.md table').first()).toBeVisible();
  // Quay lại đúng bài.
  await page.getByRole('link', { name: /Quay lại Bài 2/ }).click();
  await expect(page).toHaveURL(/\/ngay-dau-vao-du-an\/$/);

  await page.goto('/tu-hoc/automation/giai-phau-folder-du-an/');
  await expect(page.locator('.mo-rong a[href="../../mo-rong/cau-truc-du-an-js/"]')).toBeVisible();
});

test('menu mọi trang chính đều có "Tự học"', async ({ page }) => {
  for (const u of ['/', '/lo-trinh/', '/so-sanh/', '/so-tay/', '/thuat-ngu/git/']) {
    await page.goto(u);
    await expect(page.locator('header .nav a', { hasText: 'Tự học' })).toHaveAttribute('href', /tu-hoc\/$/);
  }
});

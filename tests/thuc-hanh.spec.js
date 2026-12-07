// Tiệm Tập Sự (/thuc-hanh/): cửa hàng để thực hành test 3 lớp.
// Kiểm: chạy được ở cả 2 chế độ (service worker trong trình duyệt, và server Node),
// và các BUG CÀI SẴN vẫn còn đó — bài thực hành dựa vào chúng.
import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CUA_HANG = '/thuc-hanh/cua-hang/';

async function dangNhap(page, email = 'an@vd.com') {
  await page.goto(CUA_HANG + '#/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('123456');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.locator('#menu')).toContainText('Đăng xuất');
}

test.describe('chế độ trình duyệt (service worker)', () => {
  test('trang hướng dẫn dẫn tới cửa hàng và công cụ SQL, đáp án giấu sẵn', async ({ page }) => {
    await page.goto('/thuc-hanh/');
    await expect(page.locator('.article h1')).toHaveText(/Tiệm Tập Sự/);
    await expect(page.locator('.md a[href="cua-hang/"]').first()).toBeVisible();
    await expect(page.locator('.md a[href="sql/"]').first()).toBeVisible();
    const dapAn = page.locator('.md details').first();
    await expect(dapAn.locator('table')).toBeHidden();
    await dapAn.locator('summary').click();
    await expect(dapAn.locator('table')).toBeVisible();
  });

  test('danh sách tải qua API giả; bug phân trang: 20 sản phẩm mà chỉ có 3 trang', async ({ page }) => {
    const res = page.waitForResponse(r => r.url().includes('/thuc-hanh/api/san-pham?'));
    await page.goto(CUA_HANG);
    const body = await (await res).json();
    expect(body).toMatchObject({ total: 20, per_page: 6 });
    await expect(page.locator('.the')).toHaveCount(6);
    await expect(page.locator('.phan-trang a')).toHaveCount(3);
    await expect(page.locator('#che-do')).toContainText('trình duyệt');
  });

  test('bug giỏ hàng: tổng trên màn hình quên nhân số lượng', async ({ page }) => {
    await dangNhap(page);
    const res = page.waitForResponse(r => r.url().endsWith('/api/gio-hang') && r.request().method() === 'GET');
    await page.goto(CUA_HANG + '#/gio');
    expect((await (await res).json()).tong).toBe(56000);
    await expect(page.locator('#tong-gio')).toHaveText(/28\.000/);
  });

  test('đặt hàng xong thấy ngay trong công cụ SQL, và dữ liệu còn sau khi tải lại', async ({ page, context }) => {
    await dangNhap(page);
    await page.goto(CUA_HANG + '#/gio');
    await page.getByRole('button', { name: 'Đặt hàng' }).click();
    await expect(page.locator('h1')).toHaveText('Đơn hàng DH-1011');

    const sql = await context.newPage();
    await sql.goto('/thuc-hanh/sql/');
    await sql.locator('#sql').fill("SELECT ma_don, trang_thai FROM don_hang WHERE ma_don = 'DH-1011';");
    await sql.getByRole('button', { name: /Chạy/ }).click();
    await expect(sql.locator('#ket-qua')).toContainText('CHO_XAC_NHAN');

    await page.reload();
    await expect(page.locator('h1')).toHaveText('Đơn hàng DH-1011');
  });

  test('công cụ SQL: liệt kê bảng, chạy được câu lệnh, báo lỗi rõ khi sai', async ({ page }) => {
    await page.goto('/thuc-hanh/sql/');
    await expect(page.locator('details.bang summary')).toHaveCount(7);
    await page.locator('#sql').fill('SELECT COUNT(*) AS n FROM san_pham;');
    await page.locator('#sql').press('Control+Enter');
    await expect(page.locator('#ket-qua td')).toHaveText('22');
    await page.locator('#sql').fill('SELECT * FROM khong_co_bang;');
    await page.getByRole('button', { name: /Chạy/ }).click();
    await expect(page.locator('#ket-qua .loi')).toContainText('no such table');
  });

  test('goiApi trong Console gửi được request "bẩn" — bug POST giỏ hàng nhận số lượng âm', async ({ page }) => {
    await dangNhap(page);
    const kq = await page.evaluate(() => goiApi('POST', 'gio-hang', { san_pham_id: 2, so_luong: -2 }));
    expect(kq.so_luong).toBe(-2);
    const sua = await page.evaluate(() => goiApi('PATCH', 'gio-hang/1', { so_luong: 0 }));
    expect(sua.loi).toContain('Số lượng');
  });

  test('bug giao diện: số điện thoại 03x bị chặn mà không gửi request', async ({ page }) => {
    await dangNhap(page);
    await page.goto(CUA_HANG + '#/toi');
    let daGui = false;
    page.on('request', r => { if (r.method() === 'PUT') daGui = true; });
    await page.getByLabel('Số điện thoại').fill('0356789012');
    await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(page.locator('#loi-toi')).toHaveText('Số điện thoại không hợp lệ');
    expect(daGui).toBe(false);
  });
});

test.describe('chế độ máy chủ Node (cho Postman)', () => {
  test.describe.configure({ mode: 'serial' });
  const PORT = 3931;
  const GOC = `http://localhost:${PORT}/thuc-hanh/`;
  const API = GOC + 'api/';
  let mayChu, fileDb, token;

  test.beforeAll(async () => {
    fileDb = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tts-')), 'test.db');
    mayChu = spawn(process.execPath, ['thuc-hanh/may-chu.js'], { env: { ...process.env, PORT: String(PORT), FILE_DB: fileDb } });
    await new Promise((ok, hong) => {
      mayChu.stdout.on('data', d => { if (String(d).includes('đang chạy')) ok(); });
      mayChu.on('exit', c => hong(new Error('may-chu.js thoát với mã ' + c)));
    });
  });
  test.afterAll(() => { mayChu?.kill(); });

  test('trang mở được, chạy ở chế độ máy chủ, không dùng service worker', async ({ page }) => {
    await page.goto(GOC + 'cua-hang/');
    await expect(page.locator('#che-do')).toContainText('máy chủ Node');
    await expect(page.locator('.the')).toHaveCount(6);
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  });

  test('đăng nhập bằng API: sai mật khẩu 401, đúng thì có token', async ({ request }) => {
    const sai = await request.post(API + 'dang-nhap', { data: { email: 'an@vd.com', mat_khau: 'sai' } });
    expect(sai.status()).toBe(401);
    const dung = await request.post(API + 'dang-nhap', { data: { email: 'an@vd.com', mat_khau: '123456' } });
    expect(dung.status()).toBe(200);
    token = (await dung.json()).token;
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect((await request.get(API + 'gio-hang')).status()).toBe(401);
  });

  test('các bug API cài sẵn vẫn còn', async ({ request }) => {
    const h = { headers: { Authorization: `Bearer ${token}` } };

    const tim = await (await request.get(API + 'san-pham?q=bánh')).json();
    expect(tim.items.some(s => s.dang_ban === 0), 'tìm kiếm lộ sản phẩm ngừng bán').toBe(true);

    const abc = await request.get(API + 'san-pham/abc');
    expect(abc.status()).toBe(500);
    expect((await abc.json()).truy_van).toContain('SELECT');
    expect((await request.get(API + 'san-pham/0%20OR%201=1')).status(), 'SQL injection').toBe(200);

    expect((await (await request.get(API + 'don-hang', h)).json()).items).toHaveLength(5);   // có 6 đơn
    expect((await (await request.get(API + 'don-hang/DH-1002', h)).json()).khach_id, 'xem đơn người khác').toBe(2);
    expect((await request.post(API + 'don-hang/DH-1003/huy', h)).status(), 'huỷ đơn đã giao').toBe(200);

    const put = await request.put(API + 'toi', { ...h, data: { ho_ten: 'Nguyễn Văn An', sdt: '0909000111' } });
    expect((await put.json()).sdt).toBe('0909000111');
    expect((await (await request.get(API + 'toi', h)).json()).sdt, 'PUT không lưu sdt').toBe('0912345678');

    const dk = await request.post(API + 'dang-ky', { data: { ho_ten: 'Trùng', email: 'an@vd.com', mat_khau: '1234567' } });
    expect(dk.status(), 'đăng ký trùng email').toBe(201);

    await request.post(API + 'gio-hang', { ...h, data: { san_pham_id: 18, so_luong: 5 } });
    const don = await request.post(API + 'don-hang', { ...h, data: { ma_giam_gia: 'TET2026' } });
    expect(don.status()).toBe(201);
    expect((await don.json()).giam_gia, 'mã hết hạn vẫn giảm').toBeGreaterThan(0);

    const kho = await request.post(GOC + '__sql', { data: { sql: 'SELECT ton_kho FROM san_pham WHERE id = 18' } });
    expect((await kho.json()).ket_qua[0].values[0][0], 'tồn kho âm').toBe(-3);
  });

  test('method sai → 405, đường dẫn sai → 404, khôi phục dữ liệu gốc', async ({ request }) => {
    expect((await request.delete(API + 'san-pham')).status()).toBe(405);
    expect((await request.get(API + 'khong-co')).status()).toBe(404);
    expect((await request.post(GOC + '__reset')).status()).toBe(200);
    const kho = await request.post(GOC + '__sql', { data: { sql: 'SELECT ton_kho FROM san_pham WHERE id = 18' } });
    expect((await kho.json()).ket_qua[0].values[0][0]).toBe(2);
  });
});

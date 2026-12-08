// ERP Tập Sự (/thuc-hanh/erp/): server Node dùng chung cho team, giai đoạn 1 (Danh mục, Mua hàng, Kho).
// Kiểm: luật nghiệp vụ chính (maker-checker, hạn mức, khoá lạc quan, tồn không âm), luồng giao diện
// nhiều người dùng, công cụ SQL chỉ-đọc, chế độ bug tắt/bật, bản lưu.
import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test.describe.configure({ mode: 'serial' });

const PORT = 3932;
const GOC = `http://127.0.0.1:${PORT}/`;
const API = GOC + 'api/';
let mayChu;

test.beforeAll(async () => {
  const thuMuc = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-'));
  mayChu = spawn(process.execPath, ['thuc-hanh/erp/may-chu.js'],
    { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', THU_MUC_DU_LIEU: thuMuc } });
  await new Promise((ok, hong) => {
    mayChu.stdout.on('data', d => { if (String(d).includes('đang chạy')) ok(); });
    mayChu.on('exit', c => hong(new Error('may-chu.js thoát với mã ' + c)));
  });
});
test.afterAll(() => { mayChu?.kill(); });

async function dangNhapApi(request, tdn) {
  const r = await request.post(API + 'dang-nhap', { data: { ten_dang_nhap: tdn, mat_khau: '123456' } });
  expect(r.status()).toBe(200);
  return { headers: { Authorization: `Bearer ${(await r.json()).token}` } };
}

async function dangNhapUi(page, tdn) {
  await page.goto(GOC + '#/dang-nhap');
  await page.evaluate(() => localStorage.clear());
  await page.goto(GOC + '#/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(tdn);
  await page.getByLabel('Mật khẩu').fill('123456');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.locator('h1')).toHaveText('Tổng quan');
}

test('dữ liệu mẫu: đủ trạng thái đơn mua, thẻ kho khớp tồn, không có tồn âm', async ({ request }) => {
  const h = await dangNhapApi(request, 'admin');
  const tq = await (await request.get(API + 'tong-quan', h)).json();
  for (const n of Object.values(tq.don_mua_theo_trang_thai)) expect(n).toBeGreaterThan(0);
  expect(tq.che_do_bug).toBe(0);
  expect(tq.san_pham_duoi_toi_thieu).toBeGreaterThan(0);

  const sql = async cau => (await (await request.post(API + 'sql', { ...h, data: { sql: cau } })).json()).ket_qua;
  expect(await sql(`SELECT 1 FROM ton_kho t WHERE so_luong != (SELECT SUM(thay_doi) FROM the_kho k
    WHERE k.san_pham_id = t.san_pham_id AND k.kho_id = t.kho_id)`)).toEqual([]);
  expect(await sql('SELECT 1 FROM ton_kho WHERE so_luong < 0')).toEqual([]);
});

test('API: chưa đăng nhập 401, sai vai trò 403, tự duyệt 403, vượt hạn mức 403', async ({ request }) => {
  expect((await request.get(API + 'don-mua')).status()).toBe(401);
  const sai = await request.post(API + 'dang-nhap', { data: { ten_dang_nhap: 'admin', mat_khau: 'sai' } });
  expect(sai.status()).toBe(401);
  const khoa = await request.post(API + 'dang-nhap', { data: { ten_dang_nhap: 'nghiviec', mat_khau: '123456' } });
  expect(khoa.status()).toBe(403);

  const kho1 = await dangNhapApi(request, 'kho1');
  const mua1 = await dangNhapApi(request, 'mua1');
  const r1 = await request.post(API + 'don-mua', { ...kho1, data: { ncc_id: 1, kho_id: 1, dong: [{ san_pham_id: 1, so_luong: 1 }] } });
  expect(r1.status()).toBe(403);

  // PO-2026-0008 do mua1 tạo, đang chờ duyệt
  const tuDuyet = await request.post(API + 'don-mua/PO-2026-0008/duyet', { ...mua1, data: {} });
  expect(tuDuyet.status()).toBe(403);
  expect((await tuDuyet.json()).loi).toContain('tự duyệt');

  // PO-2026-0010: tiền hàng 48tr, cộng VAT 52,8tr > hạn mức 50tr → Mua hàng không duyệt được
  const vuot = await request.post(API + 'don-mua/PO-2026-0010/duyet', { ...mua1, data: {} });
  expect(vuot.status()).toBe(403);
  expect((await vuot.json()).loi).toContain('vượt hạn mức');
});

test('API: hai người sửa cùng đơn → người sau nhận 409', async ({ request }) => {
  const mua1 = await dangNhapApi(request, 'mua1');
  const po = await (await request.get(API + 'don-mua/PO-2026-0011', mua1)).json();
  const lan1 = await request.put(API + 'don-mua/PO-2026-0011', { ...mua1, data: { ghi_chu: 'Lần 1', phien_ban: po.phien_ban } });
  expect(lan1.status()).toBe(200);
  const lan2 = await request.put(API + 'don-mua/PO-2026-0011', { ...mua1, data: { ghi_chu: 'Lần 2', phien_ban: po.phien_ban } });
  expect(lan2.status()).toBe(409);
  expect((await lan2.json()).phien_ban_hien_tai).toBe(po.phien_ban + 1);
});

test('API: chuyển kho vượt tồn bị chặn; huỷ phiếu trả lại tồn', async ({ request }) => {
  const kho1 = await dangNhapApi(request, 'kho1');
  const tonTruoc = async () => (await (await request.get(API + 'san-pham/22', kho1)).json()).ton;
  const truoc = await tonTruoc();
  const vuot = await request.post(API + 'phieu-kho/chuyen-kho', { ...kho1, data: { kho_id: 1, kho_den_id: 2, dong: [{ san_pham_id: 22, so_luong: 99 }] } });
  expect(vuot.status()).toBe(409);
  const ok = await request.post(API + 'phieu-kho/chuyen-kho', { ...kho1, data: { kho_id: 1, kho_den_id: 2, dong: [{ san_pham_id: 22, so_luong: 1 }] } });
  expect(ok.status()).toBe(201);
  const so = (await ok.json()).so_ct;
  expect((await request.post(API + `phieu-kho/${so}/huy`, { ...kho1, data: {} })).status()).toBe(400);   // thiếu lý do
  expect((await request.post(API + `phieu-kho/${so}/huy`, { ...kho1, data: { ly_do: 'test' } })).status()).toBe(200);
  expect(await tonTruoc()).toEqual(truoc);
});

test('giao diện: mua1 tạo và gửi duyệt → mua2 duyệt → kho1 nhận một phần', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await dangNhapUi(page, 'mua1');
  await page.locator('aside').getByRole('link', { name: 'Đơn mua hàng' }).click();
  await page.getByRole('link', { name: '+ Tạo đơn mua' }).click();
  await page.getByLabel('Nhà cung cấp').selectOption({ label: 'NCC-001 — Công ty TNHH Giấy Sao Khuê (bịa)' });
  await page.getByLabel('Kho nhận').selectOption({ label: 'KHO-HN — Kho Hà Nội' });
  await page.getByLabel('Sản phẩm dòng 1').selectOption({ label: 'VPP-GIAY-A4-80 — Giấy A4 80gsm (ram 500 tờ)' });
  await page.getByLabel('Số lượng dòng 1').fill('10');
  await expect(page.locator('#t-tong')).toHaveText('825.000 đ');       // 10 × 75.000 + 10% VAT
  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(page.locator('h1')).toContainText('Nháp');
  const so = (await page.locator('h1').textContent()).match(/PO-\d{4}-\d{4}/)[0];
  await page.getByRole('button', { name: 'Gửi duyệt' }).click();
  await expect(page.locator('h1')).toContainText('Chờ duyệt');
  await expect(page.getByRole('button', { name: 'Duyệt', exact: true })).toHaveCount(0);
  await expect(page.locator('.goi-y')).toContainText('không tự duyệt');

  await dangNhapUi(page, 'mua2');
  await page.goto(GOC + '#/don-mua/' + so);
  await page.getByRole('button', { name: 'Duyệt', exact: true }).click();
  await expect(page.locator('h1')).toContainText('Đã duyệt');

  await dangNhapUi(page, 'kho1');
  await page.goto(GOC + '#/don-mua/' + so);
  await page.getByRole('link', { name: 'Nhận hàng' }).click();
  await page.getByLabel('Nhận VPP-GIAY-A4-80').fill('4');
  await page.getByRole('button', { name: 'Xác nhận nhập kho' }).click();
  await expect(page.locator('h1')).toContainText('Nhận một phần');
  await expect(page.locator('#dong-po tbody td').nth(9)).toHaveText('6');
  await expect(page.locator('#lich-su')).toContainText('Lê Văn Minh');
});

test('công cụ SQL: người thường chạy trên bản sao, mật khẩu bị che, không làm hỏng dữ liệu chung', async ({ request }) => {
  const kho1 = await dangNhapApi(request, 'kho1');
  const r = await (await request.post(API + 'sql', { ...kho1, data: { sql: "DELETE FROM kho; SELECT mat_khau FROM nguoi_dung LIMIT 1;" } })).json();
  expect(r.chi_doc).toBe(true);
  expect(r.ket_qua[0].values[0][0]).toBe('******');
  expect((await (await request.get(API + 'kho', kho1)).json()).total).toBe(3);
});

test('chế độ bug: mặc định tắt, admin bật thì tự duyệt được, tắt lại thì hết', async ({ request }) => {
  const admin = await dangNhapApi(request, 'admin');
  const mua2 = await dangNhapApi(request, 'mua2');
  expect((await request.put(API + 'cau-hinh', { ...mua2, data: { che_do_bug: 1 } })).status()).toBe(403);
  expect((await (await request.put(API + 'cau-hinh', { ...admin, data: { che_do_bug: 1 } })).json()).che_do_bug).toBe(1);
  // PO-2026-0012 do mua2 tạo (nháp) → gửi duyệt rồi tự duyệt
  expect((await request.post(API + 'don-mua/PO-2026-0012/gui-duyet', { ...mua2, data: {} })).status()).toBe(200);
  expect((await request.post(API + 'don-mua/PO-2026-0012/duyet', { ...mua2, data: {} })).status()).toBe(200);
  await request.put(API + 'cau-hinh', { ...admin, data: { che_do_bug: 0 } });
  // PO-2026-0009 của mua2, chờ duyệt → bug tắt nên lại bị chặn
  expect((await request.post(API + 'don-mua/PO-2026-0009/duyet', { ...mua2, data: {} })).status()).toBe(403);
});

test('bản lưu: lưu → đổi dữ liệu → khôi phục về như cũ, không bị đăng xuất', async ({ request }) => {
  const admin = await dangNhapApi(request, 'admin');
  expect((await request.post(API + 'admin/ban-luu', { ...admin, data: { ten: 'Trước sprint 12' } })).status()).toBe(201);
  const kho = await request.post(API + 'kho', { ...admin, data: { ma: 'KHO-CT', ten: 'Kho Cần Thơ' } });
  expect(kho.status()).toBe(201);
  expect((await request.post(API + 'admin/ban-luu/truoc-sprint-12/khoi-phuc', { ...admin, data: {} })).status()).toBe(200);
  const ds = await request.get(API + 'kho', admin);
  expect(ds.status()).toBe(200);
  expect((await ds.json()).items.map(k => k.ma)).not.toContain('KHO-CT');
  const kho1 = await dangNhapApi(request, 'kho1');
  expect((await request.get(API + 'admin/ban-luu', kho1)).status()).toBe(403);
});

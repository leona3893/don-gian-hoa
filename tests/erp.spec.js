// ERP Tập Sự (/thuc-hanh/erp/): server Node dùng chung cho team, giai đoạn 1 (Danh mục, Mua hàng, Kho)
// giai đoạn 2 (Bán hàng) và giai đoạn 3 (Kế toán). Kiểm: luật nghiệp vụ chính (maker-checker, hạn mức, chiết khấu,
// khoá lạc quan, tồn không âm, hoá đơn không vượt số đã giao, công nợ, khoá sổ), báo cáo tự khớp, luồng giao diện
// nhiều người dùng, công cụ SQL chỉ-đọc, chế độ bug tắt/bật, bản lưu, nâng cấp dữ liệu cũ.
import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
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
  for (const n of Object.values(tq.don_ban_theo_trang_thai)) expect(n).toBeGreaterThan(0);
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

test('API bán hàng: quyền, chiết khấu, giá vốn, khách ngừng giao dịch, không đủ tồn', async ({ request }) => {
  const ban1 = await dangNhapApi(request, 'ban1');
  const mua1 = await dangNhapApi(request, 'mua1');
  const dong = [{ san_pham_id: 2, so_luong: 1 }];
  expect((await request.post(API + 'don-ban', { ...mua1, data: { khach_hang_id: 1, kho_id: 1, dong } })).status()).toBe(403);
  const lo = await request.post(API + 'don-ban', { ...ban1, data: { khach_hang_id: 1, kho_id: 1, dong: [{ san_pham_id: 2, so_luong: 1, chiet_khau: 25 }] } });
  expect(lo.status()).toBe(400);                                             // 95.000 × 75% < giá vốn 75.000
  expect((await lo.json()).loi).toContain('giá vốn');
  expect((await request.post(API + 'don-ban', { ...ban1, data: { khach_hang_id: 10, kho_id: 1, dong } })).status()).toBe(400);

  // SO-2026-0009: chiết khấu 12% > 10% → Bán hàng không xác nhận được
  const ck = await request.post(API + 'don-ban/SO-2026-0009/xac-nhan', { ...ban1, data: {} });
  expect(ck.status()).toBe(403);
  expect((await ck.json()).loi).toContain('chỉ Quản trị');

  // SO-2026-0008: kho HCM không còn máy in → xuất bị chặn, không ghi gì
  const kho2 = await dangNhapApi(request, 'kho2');
  const so8 = await (await request.get(API + 'don-ban/SO-2026-0008', kho2)).json();
  const xuat = await request.post(API + 'don-ban/SO-2026-0008/xuat-kho', { ...kho2, data: { dong: so8.dong.map(l => ({ dong_id: l.id, so_luong: l.so_luong })) } });
  expect(xuat.status()).toBe(409);
  expect((await (await request.get(API + 'don-ban/SO-2026-0008', kho2)).json()).phien_ban).toBe(so8.phien_ban);
});

test('API hoá đơn: chỉ Kế toán lập, không lập trùng, huỷ phiếu xuất phải huỷ hoá đơn trước', async ({ request }) => {
  const ban1 = await dangNhapApi(request, 'ban1');
  const ketoan = await dangNhapApi(request, 'ketoan1');
  const kho1 = await dangNhapApi(request, 'kho1');
  expect((await request.post(API + 'don-ban/SO-2026-0003/hoa-don', { ...ban1, data: {} })).status()).toBe(403);
  const hd = await request.post(API + 'don-ban/SO-2026-0003/hoa-don', { ...ketoan, data: {} });
  expect(hd.status()).toBe(201);
  const hoaDon = await hd.json();
  const so3 = await (await request.get(API + 'don-ban/SO-2026-0003', ketoan)).json();
  expect(so3.trang_thai).toBe('HOAN_THANH');
  expect(hoaDon.tong_tien).toBe(so3.tong_tien);
  expect((await request.post(API + 'don-ban/SO-2026-0003/hoa-don', { ...ketoan, data: {} })).status()).toBe(409);

  const xk = so3.phieu_xuat[0].so_ct;
  const huyXk = await request.post(API + `phieu-kho/${xk}/huy`, { ...kho1, data: { ly_do: 'test' } });
  expect(huyXk.status()).toBe(409);
  expect((await huyXk.json()).loi).toContain('huỷ hoá đơn');
  expect((await request.post(API + `hoa-don/${hoaDon.so_ct}/huy`, { ...ketoan, data: { ly_do: 'Sai ngày' } })).status()).toBe(200);
  expect((await (await request.get(API + 'don-ban/SO-2026-0003', ketoan)).json()).trang_thai).toBe('DA_GIAO');

  const tonTruoc = (await (await request.get(API + 'san-pham/2', kho1)).json()).ton[0].so_luong;
  expect((await request.post(API + `phieu-kho/${xk}/huy`, { ...kho1, data: { ly_do: 'test' } })).status()).toBe(200);
  expect((await (await request.get(API + 'san-pham/2', kho1)).json()).ton[0].so_luong).toBe(tonTruoc + 30);
  expect((await (await request.get(API + 'don-ban/SO-2026-0003', ketoan)).json()).trang_thai).toBe('DA_XAC_NHAN');
});

test('giao diện: ban1 tạo và xác nhận đơn bán → kho1 xuất một phần → ketoan1 lập hoá đơn', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await dangNhapUi(page, 'ban1');
  await page.locator('aside').getByRole('link', { name: 'Đơn bán hàng' }).click();
  await page.getByRole('link', { name: '+ Tạo đơn bán' }).click();
  await page.getByLabel('Khách hàng').selectOption({ label: 'KH-001 — Công ty CP Phần Mềm Mây Trắng (bịa)' });
  await page.getByLabel('Kho xuất').selectOption({ label: 'KHO-HN — Kho Hà Nội' });
  await page.getByLabel('Sản phẩm dòng 1').selectOption({ label: 'VPP-GIAY-A4-80 — Giấy A4 80gsm (ram 500 tờ)' });
  await page.getByLabel('Số lượng dòng 1').fill('10');
  await page.getByLabel('Chiết khấu dòng 1').fill('5');
  await expect(page.locator('#t-tong')).toHaveText('992.750 đ');      // 10 × 95.000 − 5% = 902.500, + 10% VAT
  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(page.locator('h1')).toContainText('Nháp');
  const so = (await page.locator('h1').textContent()).match(/SO-\d{4}-\d{4}/)[0];
  await page.getByRole('button', { name: 'Xác nhận đơn' }).click();
  await expect(page.locator('h1')).toContainText('Đã xác nhận');

  await dangNhapUi(page, 'kho1');
  await expect(page.locator('[data-dem="viec-ban"] .dem')).toBeVisible();
  await page.goto(GOC + '#/don-ban/' + so);
  await page.getByRole('link', { name: 'Xuất kho' }).click();
  await page.getByLabel('Xuất VPP-GIAY-A4-80').fill('6');
  await page.getByRole('button', { name: 'Xác nhận xuất kho' }).click();
  await expect(page.locator('h1')).toContainText('Giao một phần');

  await dangNhapUi(page, 'ketoan1');
  await page.goto(GOC + '#/don-ban/' + so);
  await page.getByRole('link', { name: 'Lập hoá đơn' }).click();
  await page.getByRole('button', { name: 'Phát hành hoá đơn' }).click();
  await expect(page.locator('h1')).toContainText('Đã phát hành');
  await expect(page.locator('#tong-hd b')).toHaveText('595.650 đ');   // 6 × 95.000 − 5% = 541.500, + 10% VAT
  await page.getByRole('link', { name: 'Về đơn ' + so }).click();
  await expect(page.locator('h1')).toContainText('Giao một phần');
  await expect(page.locator('#dong-so tbody td').nth(10)).toHaveText('6');
});

test('API phiếu thu: chỉ Kế toán, không thu quá nợ, hoá đơn đã thu thì không huỷ được', async ({ request }) => {
  const ban1 = await dangNhapApi(request, 'ban1');
  const kt = await dangNhapApi(request, 'ketoan1');
  const thu = (h, so_tien) => request.post(API + 'phieu-tien/thu', { ...h, data: { khach_hang_id: 2, phuong_thuc: 'CHUYEN_KHOAN', phan_bo: [{ hoa_don: 'HD-2026-0002', so_tien }] } });
  const hd = async () => (await request.get(API + 'hoa-don/HD-2026-0002', kt)).json();
  const truoc = await hd();
  expect(truoc.con_no).toBe(2785000);
  expect((await thu(ban1, 1000)).status()).toBe(403);
  const vuot = await thu(kt, truoc.con_no + 1);
  expect(vuot.status()).toBe(400);
  expect((await vuot.json()).loi).toContain('chỉ còn nợ');
  const ok = await thu(kt, 785000);
  expect(ok.status()).toBe(201);
  expect((await hd()).con_no).toBe(2000000);
  const huyHd = await request.post(API + 'hoa-don/HD-2026-0002/huy', { ...kt, data: { ly_do: 'test' } });
  expect(huyHd.status()).toBe(409);
  expect((await huyHd.json()).loi).toContain('phiếu thu');
  expect((await request.post(API + `phieu-tien/${(await ok.json()).so_ct}/huy`, { ...kt, data: { ly_do: 'test' } })).status()).toBe(200);
  expect((await hd()).con_no).toBe(2785000);
});

test('API phiếu chi: hạn mức chi, không trả quá hàng đã nhận, đã trả thì không huỷ được phiếu nhập', async ({ request }) => {
  const kt = await dangNhapApi(request, 'ketoan1');
  const kho1 = await dangNhapApi(request, 'kho1');
  const chi = (ncc_id, don_mua, so_tien) => request.post(API + 'phieu-tien/chi', { ...kt, data: { ncc_id, phuong_thuc: 'CHUYEN_KHOAN', phan_bo: [{ don_mua, so_tien }] } });
  // PO-2026-0003 đã duyệt nhưng chưa nhận hàng → chưa nợ đồng nào
  const chuaNhan = await chi(3, 'PO-2026-0003', 1000);
  expect(chuaNhan.status()).toBe(400);
  expect((await chuaNhan.json()).loi).toContain('đã nhận');
  // PO-2026-0004 nhận đủ, chưa trả: hạ tạm hạn mức chi xuống 1tr để thử phiếu chi vượt hạn mức
  const admin = await dangNhapApi(request, 'admin');
  await request.put(API + 'cau-hinh', { ...admin, data: { han_muc_chi: 1000000 } });
  const vuotHm = await chi(5, 'PO-2026-0004', 2000000);
  expect(vuotHm.status()).toBe(403);
  expect((await vuotHm.json()).loi).toContain('hạn mức chi');
  await request.put(API + 'cau-hinh', { ...admin, data: { han_muc_chi: 20000000 } });
  // PO-2026-0001 đã trả đủ → huỷ phiếu nhập của nó phải bị chặn
  const po1 = await (await request.get(API + 'don-mua/PO-2026-0001', kt)).json();
  expect(po1.thanh_toan.con_phai_tra).toBe(0);
  const huyNk = await request.post(API + `phieu-kho/${po1.phieu_nhap[0].so_ct}/huy`, { ...kho1, data: { ly_do: 'test' } });
  expect(huyNk.status()).toBe(409);
  expect((await huyNk.json()).loi).toContain('phiếu chi');
});

test('hạn mức công nợ: Bán hàng không xác nhận được đơn làm khách vượt hạn mức, Quản trị thì được', async ({ request }) => {
  const ban2 = await dangNhapApi(request, 'ban2');
  const admin = await dangNhapApi(request, 'admin');
  // KH-005 hạn mức 1tr, đang có SO-2026-0007 (1,2tr) đã xác nhận chưa lập hoá đơn
  const tao = await request.post(API + 'don-ban', { ...ban2, data: { khach_hang_id: 5, kho_id: 2, dong: [{ san_pham_id: 24, so_luong: 1 }] } });
  const so = (await tao.json()).so_ct;
  const bi = await request.post(API + `don-ban/${so}/xac-nhan`, { ...ban2, data: {} });
  expect(bi.status()).toBe(403);
  expect((await bi.json()).loi).toContain('hạn mức công nợ');
  expect((await (await request.get(API + 'don-ban/' + so, ban2)).json()).ly_do_khong_xac_nhan).toContain('hạn mức công nợ');
  expect((await request.post(API + `don-ban/${so}/xac-nhan`, { ...admin, data: {} })).status()).toBe(200);
});

test('khoá sổ: chặn lập và huỷ chứng từ trong kỳ đã khoá; Kế toán không lùi được, Quản trị thì được', async ({ request }) => {
  const kt = await dangNhapApi(request, 'ketoan1');
  const kho1 = await dangNhapApi(request, 'kho1');
  const admin = await dangNhapApi(request, 'admin');
  expect((await request.put(API + 'khoa-so', { ...kho1, data: { ngay_khoa_so: '2026-11-30' } })).status()).toBe(403);
  expect((await request.put(API + 'khoa-so', { ...kt, data: { ngay_khoa_so: '2026-11-30' } })).status()).toBe(200);
  const huy = await request.post(API + 'phieu-kho/CK-2026-0001/huy', { ...kho1, data: { ly_do: 'test' } });
  expect(huy.status()).toBe(409);
  expect((await huy.json()).loi).toContain('khoá');
  const lap = await request.post(API + 'phieu-kho/dieu-chinh', { ...kho1, data: { kho_id: 1, ngay_ct: '2026-11-15', ly_do: 'test', dong: [{ san_pham_id: 1, so_luong: 1 }] } });
  expect(lap.status()).toBe(409);
  expect((await request.put(API + 'khoa-so', { ...kt, data: { ngay_khoa_so: '2026-10-31' } })).status()).toBe(403);
  expect((await request.put(API + 'khoa-so', { ...admin, data: { ngay_khoa_so: '2026-10-31' } })).status()).toBe(200);
});

test('báo cáo: nhập–xuất–tồn tự khớp và khớp tồn kho; công nợ khớp tổng quan; chỉ Kế toán xem lãi gộp', async ({ request }) => {
  const kt = await dangNhapApi(request, 'ketoan1');
  const ban1 = await dangNhapApi(request, 'ban1');
  for (const q of ['?tu_ngay=2026-11-01&den_ngay=2026-11-30', '?tu_ngay=2026-11-01&kho_id=2', '']) {
    const nxt = await (await request.get(API + 'bao-cao/nhap-xuat-ton' + q, ban1)).json();
    for (const r of nxt.items) expect(r.dau_ky + r.nhap - r.xuat).toBe(r.cuoi_ky);
  }
  const ton = await (await request.get(API + 'ton-kho', kt)).json();
  const nxt = await (await request.get(API + 'bao-cao/nhap-xuat-ton', kt)).json();
  expect(nxt.tong.gia_tri_cuoi).toBe(ton.tong_gia_tri);
  const tq = await (await request.get(API + 'tong-quan', kt)).json();
  expect((await (await request.get(API + 'bao-cao/cong-no-phai-thu', kt)).json()).tong.con_no).toBe(tq.phai_thu);
  expect((await (await request.get(API + 'bao-cao/cong-no-phai-tra', kt)).json()).tong.con_phai_tra).toBe(tq.phai_tra);
  expect((await request.get(API + 'bao-cao/lai-gop', ban1)).status()).toBe(403);
  const lg = await (await request.get(API + 'bao-cao/lai-gop?tu_ngay=2026-11-01', kt)).json();
  expect(lg.tong.lai_gop).toBe(lg.tong.doanh_thu - lg.tong.gia_von);
});

test('giao diện: ketoan1 thu tiền từ trang hoá đơn → hoá đơn chuyển đã thanh toán', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await dangNhapUi(page, 'ketoan1');
  await page.goto(GOC + '#/hoa-don/HD-2026-0004');
  await page.getByRole('link', { name: 'Lập phiếu thu' }).click();
  await expect(page.getByLabel('Thu HD-2026-0004')).toHaveValue('1917000');
  await expect(page.locator('#t-phieu')).toHaveText('1.917.000 đ');
  await page.getByRole('button', { name: 'Lưu phiếu thu' }).click();
  await expect(page.locator('h1')).toContainText('Phiếu thu PT-2026-');
  await page.getByRole('link', { name: 'HD-2026-0004' }).click();
  await expect(page.locator('h1')).toContainText('Đã thanh toán');
  await expect(page.locator('#thanh-toan-hd')).toContainText('Còn nợ0 đ');
});

test('nâng cấp: dữ liệu của giai đoạn 1 mở bằng bản mới không mất gì, có thêm phần Bán hàng', async () => {
  const require = createRequire(import.meta.url);
  const initSqlJs = require('../thuc-hanh/vendor/sql-wasm.js');
  const Erp = require('../thuc-hanh/erp/api.js');
  const SQL = await initSqlJs();
  const doc = f => fs.readFileSync(path.join('thuc-hanh/erp/du-lieu', f), 'utf8');
  const cu = new SQL.Database();
  cu.exec(doc('erp.sql'));
  cu.run("INSERT INTO phieu_kho (so_ct, loai, ngay_ct, kho_id, trang_thai, nguoi_tao, ngay_tao) VALUES ('DC-2026-0001', 'DIEU_CHINH', '2026-11-01', 1, 'HOAN_THANH', 1, '2026-11-01 08:00:00')");
  const db = Erp.moDb(SQL, cu.export(), { goc: doc('erp.sql'), banHang: doc('ban-hang.sql'), keToan: doc('ke-toan.sql') });
  expect(db.get('SELECT so_ct, don_ban_id FROM phieu_kho')).toEqual({ so_ct: 'DC-2026-0001', don_ban_id: null });
  expect(db.get('SELECT COUNT(*) AS n FROM khach_hang').n).toBe(10);
  expect(db.get("SELECT vai_tro FROM nguoi_dung WHERE ten_dang_nhap = 'ban2'").vai_tro).toBe('BAN_HANG');
  expect(db.get("SELECT han_muc_no FROM khach_hang WHERE ma = 'KH-001'").han_muc_no).toBe(10000000);
  // mở lại lần nữa: không ghi đè hạn mức người dùng đã sửa
  db.run("UPDATE khach_hang SET han_muc_no = 1 WHERE ma = 'KH-001'");
  const db2 = Erp.moDb(SQL, db.xuat(), { goc: doc('erp.sql'), banHang: doc('ban-hang.sql'), keToan: doc('ke-toan.sql') });
  expect(db2.get("SELECT han_muc_no FROM khach_hang WHERE ma = 'KH-001'").han_muc_no).toBe(1);
  expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
});

test('chế độ bug: mặc định tắt, admin bật thì tự duyệt được, tắt lại thì hết', async ({ request }) => {
  const admin = await dangNhapApi(request, 'admin');
  const mua2 = await dangNhapApi(request, 'mua2');
  expect((await request.put(API + 'cau-hinh', { ...mua2, data: { che_do_bug: 1 } })).status()).toBe(403);
  expect((await (await request.put(API + 'cau-hinh', { ...admin, data: { che_do_bug: 1 } })).json()).che_do_bug).toBe(1);
  // PO-2026-0012 do mua2 tạo (nháp) → gửi duyệt rồi tự duyệt
  expect((await request.post(API + 'don-mua/PO-2026-0012/gui-duyet', { ...mua2, data: {} })).status()).toBe(200);
  expect((await request.post(API + 'don-mua/PO-2026-0012/duyet', { ...mua2, data: {} })).status()).toBe(200);
  // B13: lập hoá đơn lần hai cho SO-2026-0001 (đã hoàn thành) — đúng ra phải bị chặn
  const ketoan = await dangNhapApi(request, 'ketoan1');
  expect((await request.post(API + 'don-ban/SO-2026-0001/hoa-don', { ...ketoan, data: {} })).status()).toBe(201);
  await request.put(API + 'cau-hinh', { ...admin, data: { che_do_bug: 0 } });
  expect((await request.post(API + 'don-ban/SO-2026-0001/hoa-don', { ...ketoan, data: {} })).status()).toBe(409);
  // B15 chỉ có khi bật bug: tắt thì thu vượt bị chặn
  const vuot = await request.post(API + 'phieu-tien/thu', { ...ketoan, data: { khach_hang_id: 1, phuong_thuc: 'TIEN_MAT', phan_bo: [{ hoa_don: 'HD-2026-0001', so_tien: 1 }] } });
  expect(vuot.status()).toBe(400);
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

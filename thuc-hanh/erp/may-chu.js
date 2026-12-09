// Máy chủ "ERP Tập Sự" — một server dùng chung cho cả team trong mạng nội bộ.
//
//   Chạy:   node thuc-hanh/erp/may-chu.js        (đứng ở thư mục gốc của repo, không cần npm install)
//   Mở:     http://<IP máy này>:3100/            (địa chỉ in ra khi server chạy)
//   API:    http://<IP máy này>:3100/api/...
//
// Biến môi trường (tuỳ chọn):
//   PORT=3100                  cổng
//   HOST=0.0.0.0               0.0.0.0 = cho máy khác trong LAN vào; 127.0.0.1 = chỉ máy này
//   THU_MUC_DU_LIEU=...        nơi lưu erp.db và các bản lưu (mặc định thuc-hanh/erp/du-lieu-chay/)
//
// Cửa sổ dòng lệnh này là "log của server": mỗi request in một dòng, kèm người gọi.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const initSqlJs = require('../vendor/sql-wasm.js');
const Erp = require('./api.js');

const PORT = Number(process.env.PORT) || 3100;
const HOST = process.env.HOST || '0.0.0.0';
const THU_MUC = path.resolve(process.env.THU_MUC_DU_LIEU || path.join(__dirname, 'du-lieu-chay'));
const FILE_DB = path.join(THU_MUC, 'erp.db');
const THU_MUC_BAN_LUU = path.join(THU_MUC, 'ban-luu');
// erp.sql: cấu trúc + danh mục giai đoạn 1; ban-hang.sql, ke-toan.sql: giai đoạn 2, 3 — cũng dùng để nâng cấp dữ liệu cũ.
const seed = () => ({
  goc: fs.readFileSync(path.join(__dirname, 'du-lieu', 'erp.sql'), 'utf8'),
  banHang: fs.readFileSync(path.join(__dirname, 'du-lieu', 'ban-hang.sql'), 'utf8'),
  keToan: fs.readFileSync(path.join(__dirname, 'du-lieu', 'ke-toan.sql'), 'utf8')
});
const FILE_TRANG = path.join(__dirname, 'index.html');

let SQL, db;

// ---------- Lưu file ----------
function ghiFile(file, bytes) {
  const tam = file + '.tam';
  fs.writeFileSync(tam, bytes);
  fs.renameSync(tam, file);            // ghi file tạm rồi đổi tên → tắt ngang không làm hỏng dữ liệu
}
const luuLai = () => ghiFile(FILE_DB, Buffer.from(db.xuat()));

// Thay toàn bộ dữ liệu nhưng giữ phiên đăng nhập → mọi người không bị đá ra.
function thayDuLieu(dbMoi) {
  const phien = db ? db.all('SELECT token, nguoi_dung_id, tao_luc FROM phien') : [];
  db = dbMoi;
  for (const p of phien) {
    db.run('INSERT OR IGNORE INTO phien (token, nguoi_dung_id, tao_luc) SELECT ?, id, ? FROM nguoi_dung WHERE id = ? AND hoat_dong = 1',
      [p.token, p.tao_luc, p.nguoi_dung_id]);
  }
  luuLai();
}
const dbGoc = () => Erp.moDb(SQL, null, seed());

// ---------- HTTP ----------
const gui = (res, status, body, loai = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': loai, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
  res.end(body == null ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const docBody = req => new Promise((ok, hong) => {
  const parts = [];
  let co = 0;
  req.on('data', c => { co += c.length; if (co > 1_000_000) { hong(new Error('quá lớn')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
});

// ---------- Bản lưu (chỉ Quản trị) ----------
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function dsBanLuu() {
  if (!fs.existsSync(THU_MUC_BAN_LUU)) return [];
  return fs.readdirSync(THU_MUC_BAN_LUU).filter(f => f.endsWith('.json')).map(f => {
    try { return JSON.parse(fs.readFileSync(path.join(THU_MUC_BAN_LUU, f), 'utf8')); } catch { return null; }
  }).filter(Boolean).sort((a, b) => b.tao_luc.localeCompare(a.tao_luc));
}

function quanTri(req, method, duong, body) {
  let nd;
  try { nd = Erp.xacThuc(db, req.headers); } catch (e) { return [e.status, e.body]; }
  if (nd.vai_tro !== 'ADMIN') return [403, { loi: 'Chỉ Quản trị được dùng chức năng này' }];
  const tra = (status, kq, hanhDong, ghiChu) => {
    if (hanhDong) { Erp.ghiLog(db, nd, hanhDong, 'he_thong', null, null, null, null, ghiChu); luuLai(); }
    return [status, kq];
  };

  if (duong === 'ban-luu' && method === 'GET') return [200, { items: dsBanLuu() }];

  if (duong === 'ban-luu' && method === 'POST') {
    let ten = '';
    try { ten = String(JSON.parse(body || '{}').ten || '').trim(); } catch { return [400, { loi: 'Body phải là JSON' }]; }
    if (!ten || ten.length > 60) return [400, { loi: 'Cần "ten" cho bản lưu, tối đa 60 ký tự' }];
    const ma = slug(ten);
    if (!ma) return [400, { loi: 'Tên bản lưu cần có chữ hoặc số' }];
    if (fs.existsSync(path.join(THU_MUC_BAN_LUU, ma + '.db'))) return [409, { loi: `Đã có bản lưu "${ma}" — đặt tên khác hoặc xoá bản cũ` }];
    fs.mkdirSync(THU_MUC_BAN_LUU, { recursive: true });
    ghiFile(path.join(THU_MUC_BAN_LUU, ma + '.db'), Buffer.from(db.xuat()));
    const meta = { ma, ten, tao_luc: new Date().toISOString(), nguoi_tao: nd.ho_ten };
    fs.writeFileSync(path.join(THU_MUC_BAN_LUU, ma + '.json'), JSON.stringify(meta, null, 2));
    return tra(201, meta, 'LUU_BAN', `Lưu bản "${ten}"`);
  }

  let m = /^ban-luu\/([a-z0-9-]+)(\/khoi-phuc)?$/.exec(duong);
  if (m) {
    const file = path.join(THU_MUC_BAN_LUU, m[1] + '.db');
    if (!fs.existsSync(file)) return [404, { loi: `Không có bản lưu "${m[1]}"` }];
    if (m[2] && method === 'POST') {
      thayDuLieu(Erp.moDb(SQL, fs.readFileSync(file), seed()));
      return tra(200, { da_khoi_phuc: m[1] }, 'KHOI_PHUC_BAN', `Khôi phục bản "${m[1]}"`);
    }
    if (!m[2] && method === 'DELETE') {
      fs.rmSync(file);
      fs.rmSync(path.join(THU_MUC_BAN_LUU, m[1] + '.json'), { force: true });
      return tra(200, { da_xoa: m[1] }, 'XOA_BAN', `Xoá bản "${m[1]}"`);
    }
    return [405, { loi: 'Sai method' }];
  }

  if (duong === 'dat-lai' && method === 'POST') {
    thayDuLieu(dbGoc());
    return tra(200, { da_dat_lai: true }, 'DAT_LAI', 'Đặt lại toàn bộ về dữ liệu gốc');
  }
  return [404, { loi: 'Không có API này' }];
}

async function xuLy(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' });
    return res.end();
  }
  if (p.startsWith('/api/')) {
    const body = await docBody(req);
    const duong = p.slice(5).replace(/\/+$/, '');
    if (duong.startsWith('admin/')) {
      const [status, kq] = quanTri(req, req.method, duong.slice(6), body);
      return gui(res, status, kq);
    }
    const kq = Erp.xuLy(db, { method: req.method, path: duong, query: Object.fromEntries(url.searchParams), headers: req.headers, body }, { SQL });
    if (req.method !== 'GET') luuLai();
    return gui(res, kq.status, kq.body);
  }
  if (req.method !== 'GET') return gui(res, 405, { loi: 'Chỉ nhận GET' });
  if (p === '/' || p === '/index.html') return gui(res, 200, fs.readFileSync(FILE_TRANG), 'text/html; charset=utf-8');
  gui(res, 404, 'Không có trang này. Mở / để vào ERP.', 'text/plain; charset=utf-8');
}

function diaChiLan() {
  return Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
}

(async () => {
  SQL = await initSqlJs();
  fs.mkdirSync(THU_MUC, { recursive: true });
  if (fs.existsSync(FILE_DB)) { db = Erp.moDb(SQL, fs.readFileSync(FILE_DB), seed()); luuLai(); }
  else { db = dbGoc(); luuLai(); }

  http.createServer((req, res) => {
    const batDau = Date.now();
    res.on('finish', () => {
      const t = new Date().toTimeString().slice(0, 8);
      const ip = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
      console.log(`${t}  ${ip.padEnd(15)} ${req.method.padEnd(6)} ${req.url}  →  ${res.statusCode}  (${Date.now() - batDau} ms)`);
    });
    xuLy(req, res).catch(e => { console.error(e); if (!res.headersSent) gui(res, 500, { loi: 'Lỗi máy chủ' }); });
  }).listen(PORT, HOST, () => {
    console.log('ERP Tập Sự đang chạy.');
    console.log(`  Máy này:        http://localhost:${PORT}/`);
    if (HOST === '0.0.0.0') for (const ip of diaChiLan()) console.log(`  Người khác mở:  http://${ip}:${PORT}/`);
    console.log(`  Dữ liệu lưu ở:  ${FILE_DB}`);
    console.log('  Đăng nhập thử:  admin / 123456 (xem HUONG-DAN.md để biết các tài khoản khác)');
    console.log('Bấm Ctrl+C để tắt.\n');
  });
})();

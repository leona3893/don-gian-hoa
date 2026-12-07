// Máy chủ thật cho "Tiệm Tập Sự" — để gọi API bằng Postman.
//
//   Chạy:   node thuc-hanh/may-chu.js          (đứng ở thư mục gốc của repo)
//   Mở:     http://localhost:3000/thuc-hanh/
//   API:    http://localhost:3000/thuc-hanh/api/san-pham
//
// Không cần npm install: database dùng sql.js có sẵn trong thuc-hanh/vendor/.
// Dữ liệu lưu ở thuc-hanh/may-chu-du-lieu.db — xoá file này (hoặc bấm "Khôi phục dữ liệu gốc"
// trên trang) để quay về dữ liệu ban đầu.
// Cửa sổ dòng lệnh này chính là "log của server": mỗi request in ra một dòng.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const initSqlJs = require('./vendor/sql-wasm.js');
const CuaHang = require('./api.js');

const PORT = Number(process.env.PORT) || 3000;
const GOC_REPO = path.resolve(__dirname, '..');
const FILE_DB = process.env.FILE_DB || path.join(__dirname, 'may-chu-du-lieu.db');
const FILE_SEED = path.join(__dirname, 'du-lieu', 'cua-hang.sql');
const TIEN_TO = '/thuc-hanh/';

const LOAI = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm',
  '.sql': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

let SQL, db;
const napGoc = () => { db = CuaHang.moDb(SQL, null, fs.readFileSync(FILE_SEED, 'utf8')); luuLai(); };
const luuLai = () => fs.writeFileSync(FILE_DB, Buffer.from(db.xuat()));

const gui = (res, status, body, loai = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': loai, 'Access-Control-Allow-Origin': '*', 'X-Chay-Tai': 'may-chu (Node)' });
  res.end(body == null ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

const docBody = req => new Promise(ok => {
  const parts = [];
  req.on('data', c => parts.push(c));
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
});

function tepTinh(res, pathname) {
  let file = path.join(GOC_REPO, decodeURIComponent(pathname));
  if (!file.startsWith(GOC_REPO)) return gui(res, 403, { loi: 'Cấm' });
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return gui(res, 404, 'Không tìm thấy trang', 'text/plain; charset=utf-8');
  gui(res, 200, fs.readFileSync(file), LOAI[path.extname(file)] || 'application/octet-stream');
}

async function xuLy(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;
  if (p === '/' ) { res.writeHead(302, { Location: TIEN_TO }); return res.end(); }
  if (p === TIEN_TO + 'che-do.json') return gui(res, 200, { che_do: 'may-chu' });
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' });
    return res.end();
  }
  if (p.startsWith(TIEN_TO + 'api/')) {
    const body = await docBody(req);
    const kq = CuaHang.xuLy(db, { method: req.method, path: p.slice((TIEN_TO + 'api/').length), query: Object.fromEntries(url.searchParams), headers: req.headers, body });
    if (req.method !== 'GET') luuLai();
    return gui(res, kq.status, kq.body);
  }
  if (p === TIEN_TO + '__sql' || p === TIEN_TO + '__reset') {
    if (req.method !== 'POST') return gui(res, 405, { loi: 'Chỉ nhận POST' });
    if (p.endsWith('__reset')) { napGoc(); return gui(res, 200, { da_khoi_phuc: true }); }
    let sql = '';
    try { sql = JSON.parse(await docBody(req)).sql; } catch { /* để chayLenh báo lỗi */ }
    const kq = CuaHang.chayLenh(db, sql);
    luuLai();
    return gui(res, kq.status, kq.body);
  }
  if (req.method !== 'GET') return gui(res, 405, { loi: 'Chỉ nhận GET' });
  tepTinh(res, p);
}

(async () => {
  SQL = await initSqlJs();
  if (fs.existsSync(FILE_DB)) db = CuaHang.moDb(SQL, fs.readFileSync(FILE_DB));
  else napGoc();

  http.createServer((req, res) => {
    const batDau = Date.now();
    res.on('finish', () => {
      const t = new Date().toTimeString().slice(0, 8);
      console.log(`${t}  ${req.method.padEnd(6)} ${req.url}  →  ${res.statusCode}  (${Date.now() - batDau} ms)`);
    });
    xuLy(req, res).catch(e => { console.error(e); if (!res.headersSent) gui(res, 500, { loi: 'Lỗi máy chủ' }); });
  }).listen(PORT, () => {
    console.log(`Tiệm Tập Sự đang chạy:`);
    console.log(`  Trang:  http://localhost:${PORT}${TIEN_TO}`);
    console.log(`  API:    http://localhost:${PORT}${TIEN_TO}api/san-pham`);
    console.log(`  Dữ liệu lưu ở: ${FILE_DB}`);
    console.log(`Bấm Ctrl+C để tắt.\n`);
  });
})();

// Service worker = "máy chủ giả" chạy ngay trong trình duyệt.
// Nó chặn mọi request tới .../thuc-hanh/api/..., trả lời bằng api.js + database SQLite (sql.js),
// và lưu database vào IndexedDB để tải lại trang không mất dữ liệu.
// Request vẫn hiện đầy đủ trong F12 → Network như gọi server thật.
importScripts('vendor/sql-wasm.js', 'api.js');

const GOC = new URL('./', self.location).href;          // .../thuc-hanh/
const GOC_PATH = new URL(GOC).pathname;
const KHOA = 'cua-hang';

// ---------- IndexedDB: nơi cất database giữa các lần mở ----------
const moKho = () => new Promise((ok, hong) => {
  const r = indexedDB.open('tiem-tap-su', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kho');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => hong(r.error);
});
const voiKho = (che, fn) => moKho().then(idb => new Promise((ok, hong) => {
  const tx = idb.transaction('kho', che);
  const r = fn(tx.objectStore('kho'));
  tx.oncomplete = () => ok(r.result);
  tx.onerror = () => hong(tx.error);
}));
const docKho = k => voiKho('readonly', s => s.get(k));
const ghiKho = (k, v) => voiKho('readwrite', s => s.put(v, k));

// ---------- Database ----------
let SQL, db, sanSang;
const napGoc = async () => {
  const seed = await (await fetch(GOC + 'du-lieu/cua-hang.sql', { cache: 'no-store' })).text();
  db = CuaHang.moDb(SQL, null, seed);
  await luuLai();
};
const luuLai = () => ghiKho(KHOA, { phienBan: CuaHang.PHIEN_BAN, bytes: db.xuat() });
const khoiTao = async () => {
  SQL = await initSqlJs({ locateFile: f => GOC + 'vendor/' + f });
  const luu = await docKho(KHOA);
  if (luu && luu.phienBan === CuaHang.PHIEN_BAN) db = CuaHang.moDb(SQL, luu.bytes);
  else await napGoc();
};
const can = () => sanSang || (sanSang = khoiTao().catch(e => { sanSang = null; throw e; }));

// Xử lý lần lượt từng request, để hai thao tác ghi không giẫm lên nhau.
let hangDoi = Promise.resolve();
const tuanTu = fn => (hangDoi = hangDoi.then(fn, fn));

const ngu = ms => new Promise(r => setTimeout(r, ms));
const traJson = ({ status, body }) => new Response(body == null ? null : JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Chay-Tai': 'trinh-duyet (service worker)' }
});

async function xuLyApi(request, url, path) {
  const body = ['GET', 'HEAD'].includes(request.method) ? '' : await request.text();
  const headers = {};
  request.headers.forEach((v, k) => { headers[k] = v; });
  await can();
  const kq = await tuanTu(async () => {
    const r = CuaHang.xuLy(db, { method: request.method, path, query: Object.fromEntries(url.searchParams), headers, body });
    if (request.method !== 'GET') await luuLai();
    return r;
  });
  await ngu(120 + Math.random() * 230);   // giả độ trễ mạng cho giống thật
  return traJson(kq);
}

async function xuLyCongCu(request, ten) {
  await can();
  if (request.method !== 'POST') return traJson({ status: 405, body: { loi: 'Chỉ nhận POST' } });
  if (ten === '__reset') return tuanTu(async () => { await napGoc(); return traJson({ status: 200, body: { da_khoi_phuc: true } }); });
  let sql = '';
  try { sql = JSON.parse(await request.text()).sql; } catch { /* để chayLenh báo lỗi */ }
  return tuanTu(async () => {
    const kq = CuaHang.chayLenh(db, sql);
    await luuLai();
    return traJson(kq);
  });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(GOC_PATH)) return;
  const rel = url.pathname.slice(GOC_PATH.length);
  const loiNgam = err => traJson({ status: 500, body: { loi: 'Máy chủ giả chưa khởi động được: ' + (err && err.message) } });
  if (rel.startsWith('api/')) e.respondWith(xuLyApi(e.request, url, rel.slice(4)).catch(loiNgam));
  else if (rel === '__sql' || rel === '__reset') e.respondWith(xuLyCongCu(e.request, rel).catch(loiNgam));
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// Trang mở bằng Ctrl+F5 không được service worker điều khiển → trang nhắn "claim" để nhận lại.
self.addEventListener('message', e => { if (e.data === 'claim') self.clients.claim(); });

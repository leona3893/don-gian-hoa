// Lõi API của "ERP Tập Sự" — giai đoạn 1: Danh mục, Mua hàng, Kho, Người dùng & phân quyền.
// Chạy trong Node qua may-chu.js (một server dùng chung cho cả team trong mạng nội bộ).
//
// Chế độ bug: mặc định TẮT. Quản trị bật ở trang Quản trị (hoặc PUT /api/cau-hinh {"che_do_bug": 1}).
// Mọi chỗ có `coBug(db)` là một BUG CÀI SẴN — danh sách đầy đủ ở HUONG-DAN.md (phần dành cho Quản trị).
'use strict';

const VAI_TRO = { ADMIN: 'Quản trị', MUA_HANG: 'Mua hàng', KHO: 'Kho', BAN_HANG: 'Bán hàng', KE_TOAN: 'Kế toán' };
const TT_PO = {
  NHAP: 'Nháp', CHO_DUYET: 'Chờ duyệt', DA_DUYET: 'Đã duyệt', NHAN_MOT_PHAN: 'Nhận một phần',
  HOAN_THANH: 'Hoàn thành', TU_CHOI: 'Từ chối', DA_HUY: 'Đã huỷ'
};
const LOAI_PHIEU = { NHAP_MUA: 'Nhập mua', CHUYEN_KHO: 'Chuyển kho', DIEU_CHINH: 'Điều chỉnh' };
const HET_HAN_PHIEN_GIO = 12;
const MAX_DONG = 50;

// ---------- Bọc sql.js ----------
const sach = v => v === undefined ? null : typeof v === 'boolean' ? Number(v)
  : v !== null && typeof v === 'object' ? JSON.stringify(v) : v;

function boc(raw) {
  raw.run('PRAGMA foreign_keys = ON');
  const all = (sql, p = []) => {
    const st = raw.prepare(sql);
    try {
      st.bind(p.map(sach));
      const rows = [];
      while (st.step()) rows.push(st.getAsObject());
      return rows;
    } finally { st.free(); }
  };
  return {
    raw,
    all,
    get: (sql, p) => all(sql, p)[0] || null,
    run(sql, p = []) {
      raw.run(sql, p.map(sach));
      return { changes: raw.getRowsModified(), lastId: raw.exec('SELECT last_insert_rowid()')[0].values[0][0] };
    },
    tx(fn) {
      raw.run('BEGIN');
      try { const r = fn(); raw.run('COMMIT'); return r; } catch (e) { raw.run('ROLLBACK'); throw e; }
    },
    xuat: () => raw.export()
  };
}

// bytes: dữ liệu đã lưu. Không có thì tạo từ file SQL gốc + chứng từ mẫu.
function moDb(SQL, bytes, seedSql) {
  if (bytes) return boc(new SQL.Database(bytes));
  const raw = new SQL.Database();
  raw.exec(seedSql);
  const db = boc(raw);
  napMau(db);
  return db;
}

// ---------- Đồng hồ (giả lập được khi tạo dữ liệu mẫu) ----------
let dongHo = () => new Date();
const pad = n => String(n).padStart(2, '0');
const bayGio = () => {
  const d = dongHo();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const homNay = () => bayGio().slice(0, 10);
const taoToken = () => require('node:crypto').randomBytes(16).toString('hex');

// ---------- Lỗi & kiểm dữ liệu vào ----------
class LoiApi extends Error {
  constructor(status, body) { super(body.loi); this.status = status; this.body = body; }
}
const loi = (status, thongBao, them) => new LoiApi(status, { loi: thongBao, ...them });
const tra = (status, body) => ({ status, body });

function docBody(req) {
  if (!req.body) return {};
  try {
    const b = JSON.parse(req.body);
    if (b === null || typeof b !== 'object' || Array.isArray(b)) throw 0;
    return b;
  } catch { throw loi(400, 'Body phải là JSON dạng object'); }
}

function soNguyen(v, ten, { min = -Infinity, max = Infinity } = {}) {
  if (v === undefined || v === null || v === '') throw loi(400, `Thiếu ${ten}`);
  if (!Number.isInteger(v)) throw loi(400, `${ten} phải là số nguyên (kiểu number trong JSON)`);
  if (v < min) throw loi(400, `${ten} phải ≥ ${min}`);
  if (v > max) throw loi(400, `${ten} phải ≤ ${max}`);
  return v;
}

function chuoi(v, ten, { batBuoc = false, toiDa = 200 } = {}) {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) {
    if (batBuoc) throw loi(400, `Thiếu ${ten}`);
    return null;
  }
  if (typeof v !== 'string') throw loi(400, `${ten} phải là chuỗi`);
  const s = v.trim();
  if (s.length > toiDa) throw loi(400, `${ten} tối đa ${toiDa} ký tự`);
  return s;
}

function ngay(v, ten, batBuoc) {
  const s = chuoi(v, ten, { batBuoc, toiDa: 10 });
  if (s === null) return null;
  const d = new Date(s + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(d) || d.toISOString().slice(0, 10) !== s) {
    throw loi(400, `${ten} phải có dạng YYYY-MM-DD và là ngày có thật`);
  }
  return s;
}

const coKhong = (v, ten) => {
  if (v === true || v === 1) return 1;
  if (v === false || v === 0) return 0;
  throw loi(400, `${ten} phải là 0/1 hoặc true/false`);
};

function phanTrang(req, macDinh = 20) {
  const trang = Math.max(1, parseInt(req.query.trang, 10) || 1);
  const per = Math.min(100, Math.max(1, parseInt(req.query.per_page, 10) || macDinh));
  return { trang, per_page: per, offset: (trang - 1) * per };
}

// ---------- Cấu hình, nhật ký, số chứng từ ----------
function cauHinh(db) {
  const o = {};
  for (const r of db.all('SELECT khoa, gia_tri FROM cau_hinh')) o[r.khoa] = r.gia_tri;
  return { han_muc_duyet_po: Number(o.han_muc_duyet_po), che_do_bug: Number(o.che_do_bug) };
}
const coBug = db => cauHinh(db).che_do_bug === 1;

function ghiLog(db, nd, hanhDong, doiTuong, id, ma, truoc, sau, ghiChu) {
  db.run(`INSERT INTO nhat_ky (thoi_gian, nguoi_dung_id, hanh_dong, doi_tuong, doi_tuong_id, ma, truoc, sau, ghi_chu)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [bayGio(), nd ? nd.id : null, hanhDong, doiTuong, id ?? null, ma ?? null, truoc ?? null, sau ?? null, ghiChu ?? null]);
}

function soMoi(db, tienTo, ngayCt) {
  const khoa = `${tienTo}-${ngayCt.slice(0, 4)}`;
  db.run('INSERT INTO so_chung_tu (khoa, so_cuoi) VALUES (?, 1) ON CONFLICT(khoa) DO UPDATE SET so_cuoi = so_cuoi + 1', [khoa]);
  return `${khoa}-${String(db.get('SELECT so_cuoi FROM so_chung_tu WHERE khoa = ?', [khoa]).so_cuoi).padStart(4, '0')}`;
}

// ---------- Đăng nhập & phân quyền ----------
function xacThuc(db, headers) {
  const m = /^Bearer\s+(\S+)$/i.exec((headers && headers.authorization) || '');
  if (!m) throw loi(401, 'Chưa đăng nhập — thiếu header Authorization: Bearer <token>');
  const nd = db.get(`SELECT n.id, n.ten_dang_nhap, n.ho_ten, n.vai_tro, n.hoat_dong, p.tao_luc
    FROM phien p JOIN nguoi_dung n ON n.id = p.nguoi_dung_id WHERE p.token = ?`, [m[1]]);
  if (!nd) throw loi(401, 'Token không hợp lệ hoặc đã đăng xuất');
  if (!nd.hoat_dong) throw loi(401, 'Tài khoản đã bị khoá');
  if ((dongHo() - new Date(nd.tao_luc.replace(' ', 'T'))) / 3600000 > HET_HAN_PHIEN_GIO) {
    throw loi(401, `Phiên đăng nhập quá ${HET_HAN_PHIEN_GIO} giờ, hãy đăng nhập lại`);
  }
  return nd;
}

function quyen(nd, ...dsVaiTro) {
  if (!dsVaiTro.includes(nd.vai_tro)) {
    throw loi(403, `Vai trò ${VAI_TRO[nd.vai_tro]} không được làm việc này (cần: ${dsVaiTro.map(v => VAI_TRO[v]).join(', ')})`);
  }
}

function dangNhap(db, _nd, b) {
  const tdn = chuoi(b.ten_dang_nhap, 'ten_dang_nhap', { batBuoc: true, toiDa: 30 });
  const mk = chuoi(b.mat_khau, 'mat_khau', { batBuoc: true, toiDa: 100 });
  const nd = db.get('SELECT id, ten_dang_nhap, ho_ten, vai_tro, hoat_dong FROM nguoi_dung WHERE ten_dang_nhap = ? AND mat_khau = ?', [tdn.toLowerCase(), mk]);
  if (!nd) throw loi(401, 'Sai tên đăng nhập hoặc mật khẩu');
  if (!nd.hoat_dong) throw loi(403, 'Tài khoản đã bị khoá, liên hệ Quản trị');
  const token = taoToken();
  db.run('INSERT INTO phien (token, nguoi_dung_id, tao_luc) VALUES (?, ?, ?)', [token, nd.id, bayGio()]);
  ghiLog(db, nd, 'DANG_NHAP', 'nguoi_dung', nd.id, nd.ten_dang_nhap);
  delete nd.hoat_dong;
  return tra(200, { token, nguoi_dung: nd });
}

function dangXuat(db, nd, _b, _p, req) {
  db.run('DELETE FROM phien WHERE token = ?', [/^Bearer\s+(\S+)$/i.exec(req.headers.authorization)[1]]);
  return tra(200, { da_dang_xuat: true });
}

const xemToi = (db, nd) => tra(200, { id: nd.id, ten_dang_nhap: nd.ten_dang_nhap, ho_ten: nd.ho_ten, vai_tro: nd.vai_tro, ten_vai_tro: VAI_TRO[nd.vai_tro] });

function doiMatKhau(db, nd, b) {
  const cu = chuoi(b.mat_khau_cu, 'mat_khau_cu', { batBuoc: true, toiDa: 100 });
  const moi = chuoi(b.mat_khau_moi, 'mat_khau_moi', { batBuoc: true, toiDa: 100 });
  if (!db.get('SELECT 1 FROM nguoi_dung WHERE id = ? AND mat_khau = ?', [nd.id, cu])) throw loi(400, 'Mật khẩu cũ không đúng');
  if (moi.length < 6) throw loi(400, 'Mật khẩu mới cần ít nhất 6 ký tự');
  if (moi === cu) throw loi(400, 'Mật khẩu mới phải khác mật khẩu cũ');
  db.run('UPDATE nguoi_dung SET mat_khau = ? WHERE id = ?', [moi, nd.id]);
  ghiLog(db, nd, 'DOI_MAT_KHAU', 'nguoi_dung', nd.id, nd.ten_dang_nhap);
  return tra(200, { da_doi: true });
}

// ---------- Người dùng (Quản trị) ----------
const COT_ND = 'id, ten_dang_nhap, ho_ten, vai_tro, hoat_dong, ngay_tao';
const motND = (db, id) => db.get(`SELECT ${COT_ND} FROM nguoi_dung WHERE id = ?`, [id]);

const dsNguoiDung = db => tra(200, { items: db.all(`SELECT ${COT_ND} FROM nguoi_dung ORDER BY id`), vai_tro: VAI_TRO });

function taoNguoiDung(db, nd, b) {
  quyen(nd, 'ADMIN');
  const tdn = chuoi(b.ten_dang_nhap, 'ten_dang_nhap', { batBuoc: true, toiDa: 30 });
  if (!/^[a-z0-9._-]{3,30}$/.test(tdn)) throw loi(400, 'ten_dang_nhap chỉ gồm chữ thường không dấu, số, dấu chấm, gạch; dài 3–30 ký tự');
  const hoTen = chuoi(b.ho_ten, 'ho_ten', { batBuoc: true, toiDa: 100 });
  if (!VAI_TRO[b.vai_tro]) throw loi(400, `vai_tro phải là một trong: ${Object.keys(VAI_TRO).join(', ')}`);
  const mk = b.mat_khau === undefined ? '123456' : chuoi(b.mat_khau, 'mat_khau', { batBuoc: true, toiDa: 100 });
  if (mk.length < 6) throw loi(400, 'Mật khẩu cần ít nhất 6 ký tự');
  if (db.get('SELECT 1 FROM nguoi_dung WHERE ten_dang_nhap = ?', [tdn])) throw loi(409, `Tên đăng nhập "${tdn}" đã tồn tại`);
  const { lastId } = db.run('INSERT INTO nguoi_dung (ten_dang_nhap, ho_ten, mat_khau, vai_tro, hoat_dong, ngay_tao) VALUES (?, ?, ?, ?, 1, ?)',
    [tdn, hoTen, mk, b.vai_tro, bayGio()]);
  const sau = motND(db, lastId);
  ghiLog(db, nd, 'TAO', 'nguoi_dung', lastId, tdn, null, sau);
  return tra(201, sau);
}

function suaNguoiDung(db, nd, b, [id]) {
  quyen(nd, 'ADMIN');
  const truoc = motND(db, Number(id));
  if (!truoc) throw loi(404, 'Không có người dùng này');
  const moi = { ...truoc };
  if (b.ho_ten !== undefined) moi.ho_ten = chuoi(b.ho_ten, 'ho_ten', { batBuoc: true, toiDa: 100 });
  if (b.vai_tro !== undefined) {
    if (!VAI_TRO[b.vai_tro]) throw loi(400, `vai_tro phải là một trong: ${Object.keys(VAI_TRO).join(', ')}`);
    moi.vai_tro = b.vai_tro;
  }
  if (b.hoat_dong !== undefined) moi.hoat_dong = coKhong(b.hoat_dong, 'hoat_dong');
  if (truoc.id === nd.id && (moi.vai_tro !== 'ADMIN' || !moi.hoat_dong)) {
    throw loi(400, 'Không tự khoá hoặc tự bỏ quyền Quản trị của chính mình');
  }
  let datLaiMk = false;
  if (b.mat_khau !== undefined) {
    const mk = chuoi(b.mat_khau, 'mat_khau', { batBuoc: true, toiDa: 100 });
    if (mk.length < 6) throw loi(400, 'Mật khẩu cần ít nhất 6 ký tự');
    db.run('UPDATE nguoi_dung SET mat_khau = ? WHERE id = ?', [mk, truoc.id]);
    datLaiMk = true;
  }
  db.run('UPDATE nguoi_dung SET ho_ten = ?, vai_tro = ?, hoat_dong = ? WHERE id = ?', [moi.ho_ten, moi.vai_tro, moi.hoat_dong, truoc.id]);
  // Khoá tài khoản / đổi vai trò / đặt lại mật khẩu → đăng xuất người đó khỏi mọi máy.
  if (!moi.hoat_dong || moi.vai_tro !== truoc.vai_tro || datLaiMk) db.run('DELETE FROM phien WHERE nguoi_dung_id = ?', [truoc.id]);
  const sau = motND(db, truoc.id);
  ghiLog(db, nd, 'SUA', 'nguoi_dung', truoc.id, truoc.ten_dang_nhap, truoc, sau, datLaiMk ? 'Đặt lại mật khẩu' : null);
  return tra(200, sau);
}

// ---------- Cấu hình ----------
const xemCauHinh = db => tra(200, cauHinh(db));

function suaCauHinh(db, nd, b) {
  quyen(nd, 'ADMIN');
  const truoc = cauHinh(db);
  const sau = { ...truoc };
  if (b.han_muc_duyet_po !== undefined) sau.han_muc_duyet_po = soNguyen(b.han_muc_duyet_po, 'han_muc_duyet_po', { min: 0 });
  if (b.che_do_bug !== undefined) sau.che_do_bug = coKhong(b.che_do_bug, 'che_do_bug');
  for (const k of Object.keys(sau)) db.run('UPDATE cau_hinh SET gia_tri = ? WHERE khoa = ?', [String(sau[k]), k]);
  ghiLog(db, nd, 'SUA', 'cau_hinh', null, null, truoc, sau);
  return tra(200, sau);
}

// ---------- Danh mục: kho, nhà cung cấp, sản phẩm (cùng một khuôn) ----------
const KIEM = {
  ma: re => v => {
    const s = chuoi(v, 'ma', { batBuoc: true, toiDa: 20 }).toUpperCase();
    if (!re.test(s)) throw loi(400, 'ma chỉ gồm chữ in hoa không dấu, số và dấu gạch ngang, dài 2–20 ký tự');
    return s;
  },
  chuoi: (ten, batBuoc, toiDa) => v => chuoi(v, ten, { batBuoc, toiDa }),
  tien: ten => v => soNguyen(v, ten, { min: 0, max: 10_000_000_000 }),
  soLuong: ten => v => soNguyen(v, ten, { min: 0, max: 1_000_000 }),
  coKhong: ten => v => coKhong(v, ten),
  mst: v => {
    const s = chuoi(v, 'ma_so_thue', { toiDa: 14 });
    if (s !== null && !/^\d{10}(\d{3})?$/.test(s)) throw loi(400, 'ma_so_thue gồm 10 hoặc 13 chữ số');
    return s;
  },
  sdt: v => {
    const s = chuoi(v, 'sdt', { toiDa: 11 });
    if (s !== null && !/^0\d{9,10}$/.test(s)) throw loi(400, 'sdt bắt đầu bằng 0, gồm 10–11 chữ số');
    return s;
  },
  email: v => {
    const s = chuoi(v, 'email', { toiDa: 100 });
    if (s !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw loi(400, 'email không đúng định dạng');
    return s;
  },
  vat: v => {
    if (![0, 5, 8, 10].includes(v)) throw loi(400, 'thue_vat phải là 0, 5, 8 hoặc 10');
    return v;
  }
};
const RE_MA = /^[A-Z0-9][A-Z0-9-]{1,19}$/;

// truong: [tên cột, hàm kiểm, bắt buộc khi tạo, giá trị mặc định khi tạo]
const DANH_MUC = {
  kho: {
    bang: 'kho', ten: 'kho', quyenSua: ['ADMIN'],
    truong: [['ma', KIEM.ma(RE_MA), true], ['ten', KIEM.chuoi('ten', true, 100), true], ['dia_chi', KIEM.chuoi('dia_chi', false, 200)],
      ['hoat_dong', KIEM.coKhong('hoat_dong'), false, 1]],
    timKiem: ['ma', 'ten']
  },
  ncc: {
    bang: 'nha_cung_cap', ten: 'nhà cung cấp', quyenSua: ['ADMIN', 'MUA_HANG'],
    truong: [['ma', KIEM.ma(RE_MA), true], ['ten', KIEM.chuoi('ten', true, 150), true], ['ma_so_thue', KIEM.mst], ['sdt', KIEM.sdt],
      ['email', KIEM.email], ['dia_chi', KIEM.chuoi('dia_chi', false, 200)], ['hoat_dong', KIEM.coKhong('hoat_dong'), false, 1]],
    timKiem: ['ma', 'ten', 'ma_so_thue']
  },
  sp: {
    bang: 'san_pham', ten: 'sản phẩm', quyenSua: ['ADMIN', 'MUA_HANG'],
    truong: [['ma', KIEM.ma(RE_MA), true], ['ten', KIEM.chuoi('ten', true, 150), true], ['don_vi', KIEM.chuoi('don_vi', true, 20), true],
      ['nhom', KIEM.chuoi('nhom', true, 50), true], ['gia_mua', KIEM.tien('gia_mua'), true], ['gia_ban', KIEM.tien('gia_ban'), true],
      ['thue_vat', KIEM.vat, true], ['ton_toi_thieu', KIEM.soLuong('ton_toi_thieu'), false, 0], ['hoat_dong', KIEM.coKhong('hoat_dong'), false, 1]],
    timKiem: ['ma', 'ten']
  }
};

function taoDanhMuc(loai) {
  const dm = DANH_MUC[loai];
  return (db, nd, b) => {
    quyen(nd, ...dm.quyenSua);
    const row = {};
    for (const [cot, kiem, batBuoc, macDinh] of dm.truong) {
      if (b[cot] === undefined && !batBuoc) { row[cot] = macDinh ?? null; continue; }
      row[cot] = kiem(b[cot]);
    }
    if (loai === 'sp' && row.gia_ban < row.gia_mua && !coBug(db)) {
      throw loi(400, 'gia_ban không được thấp hơn gia_mua');
    }
    if (db.get(`SELECT 1 FROM ${dm.bang} WHERE ma = ?`, [row.ma])) throw loi(409, `Mã ${row.ma} đã tồn tại`);
    const cots = Object.keys(row);
    const { lastId } = db.run(`INSERT INTO ${dm.bang} (${cots.join(', ')}) VALUES (${cots.map(() => '?').join(', ')})`, cots.map(c => row[c]));
    const sau = db.get(`SELECT * FROM ${dm.bang} WHERE id = ?`, [lastId]);
    ghiLog(db, nd, 'TAO', dm.bang, lastId, row.ma, null, sau);
    return tra(201, sau);
  };
}

function suaDanhMuc(loai) {
  const dm = DANH_MUC[loai];
  return (db, nd, b, [id]) => {
    quyen(nd, ...dm.quyenSua);
    const truoc = db.get(`SELECT * FROM ${dm.bang} WHERE id = ?`, [Number(id)]);
    if (!truoc) throw loi(404, `Không có ${dm.ten} này`);
    if (b.ma !== undefined && String(b.ma).toUpperCase() !== truoc.ma) throw loi(400, 'Không được đổi mã sau khi đã tạo');
    const moi = { ...truoc };
    for (const [cot, kiem] of dm.truong) if (cot !== 'ma' && b[cot] !== undefined) moi[cot] = kiem(b[cot]);
    if (loai === 'sp' && moi.gia_ban < moi.gia_mua && !coBug(db)) throw loi(400, 'gia_ban không được thấp hơn gia_mua');
    if (truoc.hoat_dong && !moi.hoat_dong) kiemNgungDung(db, loai, truoc);
    const cots = dm.truong.map(t => t[0]).filter(c => c !== 'ma');
    db.run(`UPDATE ${dm.bang} SET ${cots.map(c => c + ' = ?').join(', ')} WHERE id = ?`, [...cots.map(c => moi[c]), truoc.id]);
    const sau = db.get(`SELECT * FROM ${dm.bang} WHERE id = ?`, [truoc.id]);
    ghiLog(db, nd, 'SUA', dm.bang, truoc.id, truoc.ma, truoc, sau);
    return tra(200, sau);
  };
}

// Ngừng dùng một danh mục khi nó còn dính chứng từ đang chạy → chặn.
const PO_DANG_CHAY = "('NHAP','CHO_DUYET','DA_DUYET','NHAN_MOT_PHAN','TU_CHOI')";
function kiemNgungDung(db, loai, row) {
  if (loai === 'kho') {
    const ton = db.get('SELECT COALESCE(SUM(so_luong), 0) AS n FROM ton_kho WHERE kho_id = ?', [row.id]).n;
    if (ton > 0) throw loi(409, `Kho ${row.ma} còn ${ton} đơn vị hàng — chuyển hết hàng đi trước khi ngừng dùng`);
    const po = db.get(`SELECT COUNT(*) AS n FROM don_mua WHERE kho_id = ? AND trang_thai IN ${PO_DANG_CHAY}`, [row.id]).n;
    if (po) throw loi(409, `Kho ${row.ma} còn ${po} đơn mua chưa xong`);
  }
  if (loai === 'ncc') {
    const po = db.get(`SELECT COUNT(*) AS n FROM don_mua WHERE ncc_id = ? AND trang_thai IN ${PO_DANG_CHAY}`, [row.id]).n;
    if (po) throw loi(409, `Nhà cung cấp ${row.ma} còn ${po} đơn mua chưa xong`);
  }
}

function dsDanhMuc(loai) {
  const dm = DANH_MUC[loai];
  return (db, nd, b, p, req) => {
    const dk = [], ts = [];
    const q = String(req.query.q || '').trim();
    if (q) { dk.push('(' + dm.timKiem.map(c => `${c} LIKE ?`).join(' OR ') + ')'); dm.timKiem.forEach(() => ts.push(`%${q}%`)); }
    if (req.query.hoat_dong === '1' || req.query.hoat_dong === '0') { dk.push('hoat_dong = ?'); ts.push(Number(req.query.hoat_dong)); }
    if (loai === 'sp' && req.query.nhom) { dk.push('nhom = ?'); ts.push(req.query.nhom); }
    const where = dk.length ? 'WHERE ' + dk.join(' AND ') : '';
    const pt = phanTrang(req, loai === 'kho' ? 100 : 20);
    const total = db.get(`SELECT COUNT(*) AS n FROM ${dm.bang} ${where}`, ts).n;
    const chon = loai === 'sp' ? `*, (SELECT COALESCE(SUM(so_luong), 0) FROM ton_kho t WHERE t.san_pham_id = ${dm.bang}.id) AS tong_ton` : '*';
    const items = db.all(`SELECT ${chon} FROM ${dm.bang} ${where} ORDER BY ma LIMIT ? OFFSET ?`, [...ts, pt.per_page, pt.offset]);
    const kq = { items, total, trang: pt.trang, per_page: pt.per_page };
    if (loai === 'sp') kq.nhom = db.all('SELECT DISTINCT nhom FROM san_pham ORDER BY nhom').map(r => r.nhom);
    return tra(200, kq);
  };
}

function motDanhMuc(loai) {
  const dm = DANH_MUC[loai];
  return (db, nd, b, [id]) => {
    const row = db.get(`SELECT * FROM ${dm.bang} WHERE id = ?`, [Number(id)]);
    if (!row) throw loi(404, `Không có ${dm.ten} này`);
    if (loai === 'sp') {
      row.ton = db.all(`SELECT k.id AS kho_id, k.ma AS kho_ma, k.ten AS kho_ten, COALESCE(t.so_luong, 0) AS so_luong
        FROM kho k LEFT JOIN ton_kho t ON t.kho_id = k.id AND t.san_pham_id = ? ORDER BY k.id`, [row.id]);
      row.tong_ton = row.ton.reduce((s, t) => s + t.so_luong, 0);
    }
    return tra(200, row);
  };
}

function theKho(db, nd, b, [id], req) {
  const sp = db.get('SELECT id, ma, ten FROM san_pham WHERE id = ?', [Number(id)]);
  if (!sp) throw loi(404, 'Không có sản phẩm này');
  const dk = ['t.san_pham_id = ?'], ts = [sp.id];
  if (req.query.kho_id) { dk.push('t.kho_id = ?'); ts.push(Number(req.query.kho_id)); }
  const pt = phanTrang(req, 50);
  const total = db.get(`SELECT COUNT(*) AS n FROM the_kho t WHERE ${dk.join(' AND ')}`, ts).n;
  const items = db.all(`SELECT t.id, t.thoi_gian, k.ma AS kho_ma, t.thay_doi, t.ton_sau, t.so_ct, t.dien_giai
    FROM the_kho t JOIN kho k ON k.id = t.kho_id WHERE ${dk.join(' AND ')} ORDER BY t.id DESC LIMIT ? OFFSET ?`, [...ts, pt.per_page, pt.offset]);
  return tra(200, { san_pham: sp, items, total, trang: pt.trang, per_page: pt.per_page });
}

// ---------- Tồn kho ----------
function doiTon(db, spId, khoId, delta, ct, dienGiai, { choPhepAm = false } = {}) {
  const r = db.get('SELECT so_luong FROM ton_kho WHERE san_pham_id = ? AND kho_id = ?', [spId, khoId]);
  const truoc = r ? r.so_luong : 0;
  const sau = truoc + delta;
  if (sau < 0 && !choPhepAm) {
    const sp = db.get('SELECT ma FROM san_pham WHERE id = ?', [spId]).ma;
    const kho = db.get('SELECT ma FROM kho WHERE id = ?', [khoId]).ma;
    throw loi(409, `Không đủ tồn: ${sp} ở ${kho} còn ${truoc}, cần trừ ${-delta}`);
  }
  db.run(`INSERT INTO ton_kho (san_pham_id, kho_id, so_luong) VALUES (?, ?, ?)
    ON CONFLICT(san_pham_id, kho_id) DO UPDATE SET so_luong = excluded.so_luong`, [spId, khoId, sau]);
  db.run('INSERT INTO the_kho (thoi_gian, san_pham_id, kho_id, thay_doi, ton_sau, phieu_id, so_ct, dien_giai) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [bayGio(), spId, khoId, delta, sau, ct.id, ct.so_ct, dienGiai]);
}

function dsTonKho(db, nd, b, p, req) {
  const khoDs = db.all('SELECT id, ma, ten, hoat_dong FROM kho ORDER BY id');
  const dk = [], ts = [];
  const q = String(req.query.q || '').trim();
  if (q) { dk.push('(s.ma LIKE ? OR s.ten LIKE ?)'); ts.push(`%${q}%`, `%${q}%`); }
  if (req.query.nhom) { dk.push('s.nhom = ?'); ts.push(req.query.nhom); }
  if (req.query.hoat_dong !== 'tat_ca') dk.push('s.hoat_dong = 1');
  const rows = db.all(`SELECT s.id, s.ma, s.ten, s.don_vi, s.nhom, s.gia_mua, s.ton_toi_thieu FROM san_pham s
    ${dk.length ? 'WHERE ' + dk.join(' AND ') : ''} ORDER BY s.ma`, ts);
  const ton = {};
  for (const t of db.all('SELECT san_pham_id, kho_id, so_luong FROM ton_kho')) (ton[t.san_pham_id] ||= {})[t.kho_id] = t.so_luong;
  let items = rows.map(s => {
    const theoKho = Object.fromEntries(khoDs.map(k => [k.ma, (ton[s.id] || {})[k.id] || 0]));
    const tong = Object.values(theoKho).reduce((a, n) => a + n, 0);
    return { ...s, theo_kho: theoKho, tong, gia_tri: tong * s.gia_mua, duoi_toi_thieu: tong < s.ton_toi_thieu };
  });
  if (req.query.duoi_toi_thieu === '1') items = items.filter(i => i.duoi_toi_thieu);
  return tra(200, { kho: khoDs, items, tong_gia_tri: items.reduce((a, i) => a + i.gia_tri, 0) });
}

// ---------- Phiếu kho ----------
function khoHoatDong(db, id, ten) {
  soNguyen(id, ten, { min: 1 });
  const k = db.get('SELECT * FROM kho WHERE id = ?', [id]);
  if (!k) throw loi(400, `${ten}: không có kho id ${id}`);
  if (!k.hoat_dong) throw loi(400, `${ten}: kho ${k.ma} đã ngừng dùng`);
  return k;
}

function docDongKho(db, b, { choPhepAm }) {
  if (!Array.isArray(b.dong) || !b.dong.length) throw loi(400, 'Cần ít nhất 1 dòng (dong)');
  if (b.dong.length > MAX_DONG) throw loi(400, `Tối đa ${MAX_DONG} dòng`);
  const daCo = new Set();
  return b.dong.map((d, i) => {
    const vt = `dong[${i}]`;
    if (!d || typeof d !== 'object') throw loi(400, `${vt} phải là object`);
    soNguyen(d.san_pham_id, `${vt}.san_pham_id`, { min: 1 });
    const sp = db.get('SELECT * FROM san_pham WHERE id = ?', [d.san_pham_id]);
    if (!sp) throw loi(400, `${vt}: không có sản phẩm id ${d.san_pham_id}`);
    if (daCo.has(sp.id)) throw loi(400, `${vt}: sản phẩm ${sp.ma} bị lặp — gộp vào một dòng`);
    daCo.add(sp.id);
    soNguyen(d.so_luong, `${vt}.so_luong`, { min: choPhepAm ? -1_000_000 : 1, max: 1_000_000 });
    if (d.so_luong === 0) throw loi(400, `${vt}.so_luong khác 0`);
    return { san_pham_id: sp.id, so_luong: d.so_luong, sp };
  });
}

function taoPhieu(db, nd, { loai, ngayCt, khoId, khoDenId = null, donMuaId = null, ghiChu = null }) {
  const so = soMoi(db, { NHAP_MUA: 'NK', CHUYEN_KHO: 'CK', DIEU_CHINH: 'DC' }[loai], ngayCt);
  const { lastId } = db.run(`INSERT INTO phieu_kho (so_ct, loai, ngay_ct, kho_id, kho_den_id, don_mua_id, trang_thai, ghi_chu, nguoi_tao, ngay_tao)
    VALUES (?, ?, ?, ?, ?, ?, 'HOAN_THANH', ?, ?, ?)`, [so, loai, ngayCt, khoId, khoDenId, donMuaId, ghiChu, nd.id, bayGio()]);
  return { id: lastId, so_ct: so };
}

function ngayChungTu(b) {
  const n = b.ngay_ct !== undefined ? ngay(b.ngay_ct, 'ngay_ct', true) : homNay();
  if (n > homNay()) throw loi(400, 'ngay_ct không được sau hôm nay');
  return n;
}

function chuyenKho(db, nd, b) {
  quyen(nd, 'KHO', 'ADMIN');
  const di = khoHoatDong(db, b.kho_id, 'kho_id');
  const den = khoHoatDong(db, b.kho_den_id, 'kho_den_id');
  if (di.id === den.id) throw loi(400, 'Kho đi và kho đến phải khác nhau');
  const dong = docDongKho(db, b, { choPhepAm: false });
  const ngayCt = ngayChungTu(b);
  const ct = taoPhieu(db, nd, { loai: 'CHUYEN_KHO', ngayCt, khoId: di.id, khoDenId: den.id, ghiChu: chuoi(b.ghi_chu, 'ghi_chu', { toiDa: 500 }) });
  for (const d of dong) {
    db.run('INSERT INTO phieu_kho_dong (phieu_id, san_pham_id, so_luong) VALUES (?, ?, ?)', [ct.id, d.san_pham_id, d.so_luong]);
    // BUG CÀI SẴN: khi bật chế độ bug, chuyển kho không kiểm tồn kho đi → tồn có thể âm.
    doiTon(db, d.san_pham_id, di.id, -d.so_luong, ct, `Chuyển sang ${den.ma}`, { choPhepAm: coBug(db) });
    doiTon(db, d.san_pham_id, den.id, d.so_luong, ct, `Nhận từ ${di.ma}`);
  }
  ghiLog(db, nd, 'TAO', 'phieu_kho', ct.id, ct.so_ct, null, { loai: 'CHUYEN_KHO', kho_di: di.ma, kho_den: den.ma, dong: dong.map(d => [d.sp.ma, d.so_luong]) });
  return tra(201, chiTietPhieu(db, ct.id));
}

function dieuChinh(db, nd, b) {
  quyen(nd, 'KHO', 'ADMIN');
  const kho = khoHoatDong(db, b.kho_id, 'kho_id');
  const lyDo = chuoi(b.ly_do, 'ly_do', { batBuoc: true, toiDa: 500 });
  const dong = docDongKho(db, b, { choPhepAm: true });
  const ngayCt = ngayChungTu(b);
  const ct = taoPhieu(db, nd, { loai: 'DIEU_CHINH', ngayCt, khoId: kho.id, ghiChu: lyDo });
  for (const d of dong) {
    db.run('INSERT INTO phieu_kho_dong (phieu_id, san_pham_id, so_luong) VALUES (?, ?, ?)', [ct.id, d.san_pham_id, d.so_luong]);
    doiTon(db, d.san_pham_id, kho.id, d.so_luong, ct, `Điều chỉnh: ${lyDo}`);
  }
  ghiLog(db, nd, 'TAO', 'phieu_kho', ct.id, ct.so_ct, null, { loai: 'DIEU_CHINH', kho: kho.ma, ly_do: lyDo, dong: dong.map(d => [d.sp.ma, d.so_luong]) });
  return tra(201, chiTietPhieu(db, ct.id));
}

function chiTietPhieu(db, id) {
  const p = db.get(`SELECT pk.*, k.ma AS kho_ma, k.ten AS kho_ten, kd.ma AS kho_den_ma, kd.ten AS kho_den_ten, dm.so_ct AS don_mua_so,
      nt.ho_ten AS ten_nguoi_tao, nh.ho_ten AS ten_nguoi_huy
    FROM phieu_kho pk JOIN kho k ON k.id = pk.kho_id LEFT JOIN kho kd ON kd.id = pk.kho_den_id
    LEFT JOIN don_mua dm ON dm.id = pk.don_mua_id JOIN nguoi_dung nt ON nt.id = pk.nguoi_tao LEFT JOIN nguoi_dung nh ON nh.id = pk.nguoi_huy
    WHERE pk.id = ?`, [id]);
  if (!p) return null;
  p.ten_loai = LOAI_PHIEU[p.loai];
  p.dong = db.all(`SELECT d.id, d.san_pham_id, s.ma, s.ten, s.don_vi, d.so_luong FROM phieu_kho_dong d JOIN san_pham s ON s.id = d.san_pham_id
    WHERE d.phieu_id = ? ORDER BY d.id`, [id]);
  return p;
}

function timPhieu(db, so) {
  const p = db.get('SELECT id FROM phieu_kho WHERE so_ct = ?', [so]);
  if (!p) throw loi(404, `Không có phiếu kho ${so}`);
  return chiTietPhieu(db, p.id);
}

const motPhieu = (db, nd, b, [so]) => tra(200, timPhieu(db, so));

function dsPhieu(db, nd, b, p, req) {
  const dk = [], ts = [];
  const q = String(req.query.q || '').trim();
  if (q) { dk.push('(pk.so_ct LIKE ? OR dm.so_ct LIKE ? OR pk.ghi_chu LIKE ?)'); ts.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (LOAI_PHIEU[req.query.loai]) { dk.push('pk.loai = ?'); ts.push(req.query.loai); }
  if (req.query.trang_thai) { dk.push('pk.trang_thai = ?'); ts.push(req.query.trang_thai); }
  if (req.query.kho_id) { dk.push('(pk.kho_id = ? OR pk.kho_den_id = ?)'); ts.push(Number(req.query.kho_id), Number(req.query.kho_id)); }
  if (req.query.tu_ngay) { dk.push('pk.ngay_ct >= ?'); ts.push(ngay(req.query.tu_ngay, 'tu_ngay')); }
  if (req.query.den_ngay) { dk.push('pk.ngay_ct <= ?'); ts.push(ngay(req.query.den_ngay, 'den_ngay')); }
  const where = dk.length ? 'WHERE ' + dk.join(' AND ') : '';
  const pt = phanTrang(req);
  const tu = 'FROM phieu_kho pk JOIN kho k ON k.id = pk.kho_id LEFT JOIN kho kd ON kd.id = pk.kho_den_id LEFT JOIN don_mua dm ON dm.id = pk.don_mua_id JOIN nguoi_dung n ON n.id = pk.nguoi_tao';
  const total = db.get(`SELECT COUNT(*) AS n ${tu} ${where}`, ts).n;
  const items = db.all(`SELECT pk.so_ct, pk.loai, pk.ngay_ct, pk.trang_thai, k.ma AS kho_ma, kd.ma AS kho_den_ma, dm.so_ct AS don_mua_so,
      pk.ghi_chu, n.ho_ten AS ten_nguoi_tao, (SELECT SUM(ABS(so_luong)) FROM phieu_kho_dong WHERE phieu_id = pk.id) AS tong_so_luong
    ${tu} ${where} ORDER BY pk.id DESC LIMIT ? OFFSET ?`, [...ts, pt.per_page, pt.offset]);
  return tra(200, { items, total, trang: pt.trang, per_page: pt.per_page });
}

function huyPhieu(db, nd, b, [so]) {
  quyen(nd, 'KHO', 'ADMIN');
  const p = timPhieu(db, so);
  if (p.trang_thai === 'DA_HUY') throw loi(409, `Phiếu ${so} đã huỷ trước đó`);
  const lyDo = chuoi(b.ly_do, 'ly_do', { batBuoc: true, toiDa: 500 });
  const ct = { id: p.id, so_ct: p.so_ct };
  if (p.loai === 'NHAP_MUA') {
    for (const d of p.dong) {
      // BUG CÀI SẴN: khi bật chế độ bug, huỷ phiếu nhập không trừ lại tồn kho (nhưng vẫn trả số đã nhận về đơn mua).
      if (!coBug(db)) doiTon(db, d.san_pham_id, p.kho_id, -d.so_luong, ct, `Huỷ phiếu nhập ${so}`);
    }
    for (const d of db.all('SELECT don_mua_dong_id, so_luong FROM phieu_kho_dong WHERE phieu_id = ?', [p.id])) {
      db.run('UPDATE don_mua_dong SET da_nhan = da_nhan - ? WHERE id = ?', [d.so_luong, d.don_mua_dong_id]);
    }
    capNhatTrangThaiNhan(db, nd, p.don_mua_id, `Huỷ phiếu nhập ${so}`);
  } else if (p.loai === 'CHUYEN_KHO') {
    for (const d of p.dong) {
      doiTon(db, d.san_pham_id, p.kho_den_id, -d.so_luong, ct, `Huỷ chuyển kho ${so}`);
      doiTon(db, d.san_pham_id, p.kho_id, d.so_luong, ct, `Huỷ chuyển kho ${so}`);
    }
  } else {
    for (const d of p.dong) doiTon(db, d.san_pham_id, p.kho_id, -d.so_luong, ct, `Huỷ điều chỉnh ${so}`);
  }
  db.run("UPDATE phieu_kho SET trang_thai = 'DA_HUY', nguoi_huy = ?, ngay_huy = ?, ly_do_huy = ? WHERE id = ?", [nd.id, bayGio(), lyDo, p.id]);
  ghiLog(db, nd, 'HUY', 'phieu_kho', p.id, so, { trang_thai: 'HOAN_THANH' }, { trang_thai: 'DA_HUY' }, lyDo);
  return tra(200, chiTietPhieu(db, p.id));
}

// ---------- Đơn mua (PO) ----------
function tinhTien(db, dong) {
  let tienHang = 0, tienThue = 0;
  for (const d of dong) {
    const tt = d.so_luong * d.don_gia;
    tienHang += tt;
    tienThue += Math.round(tt * d.thue_vat / 100);
  }
  // BUG CÀI SẴN: khi bật chế độ bug, thuế cả đơn tính theo VAT của dòng đầu tiên
  // → đơn trộn hàng 8% và 10% bị sai tiền thuế.
  if (coBug(db) && dong.length) tienThue = Math.round(tienHang * dong[0].thue_vat / 100);
  return { tien_hang: tienHang, tien_thue: tienThue, tong_tien: tienHang + tienThue };
}

function docDauPO(db, b, cu) {
  const nccId = b.ncc_id !== undefined ? soNguyen(b.ncc_id, 'ncc_id', { min: 1 }) : cu && cu.ncc_id;
  if (!nccId) throw loi(400, 'Thiếu ncc_id');
  const ncc = db.get('SELECT * FROM nha_cung_cap WHERE id = ?', [nccId]);
  if (!ncc) throw loi(400, `Không có nhà cung cấp id ${nccId}`);
  if (!ncc.hoat_dong) throw loi(400, `Nhà cung cấp ${ncc.ma} đang ngừng giao dịch`);
  const kho = b.kho_id !== undefined || !cu ? khoHoatDong(db, b.kho_id, 'kho_id') : khoHoatDong(db, cu.kho_id, 'kho_id');
  const ngayDat = b.ngay_dat !== undefined ? ngay(b.ngay_dat, 'ngay_dat', true) : (cu ? cu.ngay_dat : homNay());
  if (ngayDat > homNay()) throw loi(400, 'ngay_dat không được sau hôm nay');
  const ngayDuKien = b.ngay_du_kien !== undefined ? ngay(b.ngay_du_kien, 'ngay_du_kien', false) : (cu ? cu.ngay_du_kien : null);
  if (ngayDuKien && ngayDuKien < ngayDat) throw loi(400, 'ngay_du_kien không được trước ngay_dat');
  const ghiChu = b.ghi_chu !== undefined ? chuoi(b.ghi_chu, 'ghi_chu', { toiDa: 500 }) : (cu ? cu.ghi_chu : null);
  return { ncc_id: ncc.id, kho_id: kho.id, ngay_dat: ngayDat, ngay_du_kien: ngayDuKien, ghi_chu: ghiChu };
}

function docDongPO(db, b) {
  if (!Array.isArray(b.dong) || !b.dong.length) throw loi(400, 'Đơn mua cần ít nhất 1 dòng (dong)');
  if (b.dong.length > MAX_DONG) throw loi(400, `Tối đa ${MAX_DONG} dòng`);
  const daCo = new Set();
  return b.dong.map((d, i) => {
    const vt = `dong[${i}]`;
    if (!d || typeof d !== 'object') throw loi(400, `${vt} phải là object`);
    soNguyen(d.san_pham_id, `${vt}.san_pham_id`, { min: 1 });
    const sp = db.get('SELECT * FROM san_pham WHERE id = ?', [d.san_pham_id]);
    if (!sp) throw loi(400, `${vt}: không có sản phẩm id ${d.san_pham_id}`);
    if (!sp.hoat_dong) throw loi(400, `${vt}: sản phẩm ${sp.ma} đã ngừng kinh doanh`);
    if (daCo.has(sp.id)) throw loi(400, `${vt}: sản phẩm ${sp.ma} bị lặp — gộp vào một dòng`);
    daCo.add(sp.id);
    soNguyen(d.so_luong, `${vt}.so_luong`, { min: 1, max: 1_000_000 });
    const donGia = d.don_gia === undefined ? sp.gia_mua : soNguyen(d.don_gia, `${vt}.don_gia`, { min: 0, max: 10_000_000_000 });
    return { san_pham_id: sp.id, so_luong: d.so_luong, don_gia: donGia, thue_vat: sp.thue_vat };
  });
}

function timPO(db, so) {
  const po = db.get('SELECT * FROM don_mua WHERE so_ct = ?', [so]);
  if (!po) throw loi(404, `Không có đơn mua ${so}`);
  return po;
}

function kiemPhienBan(po, b, batBuoc) {
  if (b.phien_ban === undefined) {
    if (batBuoc) throw loi(400, 'Thiếu phien_ban — lấy từ GET đơn mua, để chắc bạn không ghi đè thay đổi của người khác');
    return;
  }
  if (b.phien_ban !== po.phien_ban) {
    throw loi(409, `Đơn ${po.so_ct} vừa được người khác thay đổi (phiên bản ${po.phien_ban}, bạn gửi ${b.phien_ban}). Tải lại rồi làm lại.`,
      { phien_ban_hien_tai: po.phien_ban });
  }
}

// Luật cho từng thao tác — ném lỗi nếu không được làm. Dùng cả để tính danh sách nút hiện trên giao diện.
const LUAT_PO = {
  sua(db, nd, po) {
    quyen(nd, 'MUA_HANG', 'ADMIN');
    if (!['NHAP', 'TU_CHOI'].includes(po.trang_thai)) throw loi(409, `Đơn đang "${TT_PO[po.trang_thai]}" — chỉ sửa được khi Nháp hoặc Từ chối`);
    if (nd.vai_tro !== 'ADMIN' && po.nguoi_tao !== nd.id) throw loi(403, 'Chỉ người tạo đơn hoặc Quản trị được sửa');
  },
  gui_duyet(db, nd, po) {
    quyen(nd, 'MUA_HANG', 'ADMIN');
    if (!['NHAP', 'TU_CHOI'].includes(po.trang_thai)) throw loi(409, `Đơn đang "${TT_PO[po.trang_thai]}" — chỉ gửi duyệt được khi Nháp hoặc Từ chối`);
    if (nd.vai_tro !== 'ADMIN' && po.nguoi_tao !== nd.id) throw loi(403, 'Chỉ người tạo đơn hoặc Quản trị được gửi duyệt');
  },
  duyet(db, nd, po) {
    quyen(nd, 'MUA_HANG', 'ADMIN');
    if (po.trang_thai !== 'CHO_DUYET') throw loi(409, `Đơn đang "${TT_PO[po.trang_thai]}" — chỉ duyệt được khi Chờ duyệt`);
    // BUG CÀI SẴN: khi bật chế độ bug, không chặn người tạo tự duyệt đơn của mình.
    if (po.nguoi_tao === nd.id && !coBug(db)) throw loi(403, 'Không được tự duyệt đơn do chính mình tạo');
    // BUG CÀI SẴN: khi bật chế độ bug, so hạn mức với tiền hàng TRƯỚC thuế thay vì tổng tiền.
    const soVoiHanMuc = coBug(db) ? po.tien_hang : po.tong_tien;
    const hanMuc = cauHinh(db).han_muc_duyet_po;
    if (soVoiHanMuc > hanMuc && nd.vai_tro !== 'ADMIN') {
      throw loi(403, `Đơn ${po.tong_tien.toLocaleString('vi-VN')} đ vượt hạn mức ${hanMuc.toLocaleString('vi-VN')} đ — chỉ Quản trị được duyệt`);
    }
  },
  tu_choi(db, nd, po) { LUAT_PO.duyet(db, nd, po); },
  huy(db, nd, po) {
    if (po.trang_thai === 'DA_HUY') throw loi(409, 'Đơn đã huỷ trước đó');
    if (['NHAN_MOT_PHAN', 'HOAN_THANH'].includes(po.trang_thai)) throw loi(409, 'Đơn đã nhận hàng — huỷ các phiếu nhập kho của đơn trước');
    quyen(nd, 'MUA_HANG', 'ADMIN');
    if (po.trang_thai !== 'DA_DUYET' && nd.vai_tro !== 'ADMIN' && po.nguoi_tao !== nd.id) throw loi(403, 'Chỉ người tạo đơn hoặc Quản trị được huỷ');
  },
  nhan_hang(db, nd, po) {
    quyen(nd, 'KHO', 'ADMIN');
    if (!['DA_DUYET', 'NHAN_MOT_PHAN'].includes(po.trang_thai)) throw loi(409, `Đơn đang "${TT_PO[po.trang_thai]}" — chỉ nhận hàng được khi Đã duyệt hoặc Nhận một phần`);
  }
};

function thaoTacDuoc(db, nd, po) {
  return Object.keys(LUAT_PO).filter(k => { try { LUAT_PO[k](db, nd, po); return true; } catch { return false; } });
}

function chiTietPO(db, nd, id) {
  const po = db.get(`SELECT d.*, n.ma AS ncc_ma, n.ten AS ncc_ten, k.ma AS kho_ma, k.ten AS kho_ten,
      nt.ho_ten AS ten_nguoi_tao, nd.ho_ten AS ten_nguoi_duyet
    FROM don_mua d JOIN nha_cung_cap n ON n.id = d.ncc_id JOIN kho k ON k.id = d.kho_id
    JOIN nguoi_dung nt ON nt.id = d.nguoi_tao LEFT JOIN nguoi_dung nd ON nd.id = d.nguoi_duyet WHERE d.id = ?`, [id]);
  po.ten_trang_thai = TT_PO[po.trang_thai];
  po.dong = db.all(`SELECT l.id, l.san_pham_id, s.ma, s.ten, s.don_vi, l.so_luong, l.don_gia, l.thue_vat,
      l.so_luong * l.don_gia AS thanh_tien, l.da_nhan, l.so_luong - l.da_nhan AS con_lai
    FROM don_mua_dong l JOIN san_pham s ON s.id = l.san_pham_id WHERE l.don_mua_id = ? ORDER BY l.id`, [id]);
  po.phieu_nhap = db.all(`SELECT so_ct, ngay_ct, trang_thai, (SELECT SUM(so_luong) FROM phieu_kho_dong WHERE phieu_id = p.id) AS tong_so_luong
    FROM phieu_kho p WHERE don_mua_id = ? ORDER BY id`, [id]);
  po.lich_su = db.all(`SELECT l.thoi_gian, l.hanh_dong, n.ho_ten, l.ghi_chu FROM nhat_ky l LEFT JOIN nguoi_dung n ON n.id = l.nguoi_dung_id
    WHERE l.doi_tuong = 'don_mua' AND l.doi_tuong_id = ? ORDER BY l.thoi_gian, l.id`, [id]);
  if (nd) po.thao_tac = thaoTacDuoc(db, nd, po);
  return po;
}

function ghiDongPO(db, poId, dong) {
  db.run('DELETE FROM don_mua_dong WHERE don_mua_id = ?', [poId]);
  for (const d of dong) {
    db.run('INSERT INTO don_mua_dong (don_mua_id, san_pham_id, so_luong, don_gia, thue_vat) VALUES (?, ?, ?, ?, ?)',
      [poId, d.san_pham_id, d.so_luong, d.don_gia, d.thue_vat]);
  }
}

function taoPO(db, nd, b) {
  quyen(nd, 'MUA_HANG', 'ADMIN');
  const dau = docDauPO(db, b, null);
  const dong = docDongPO(db, b);
  const tien = tinhTien(db, dong);
  const so = soMoi(db, 'PO', dau.ngay_dat);
  const { lastId } = db.run(`INSERT INTO don_mua (so_ct, ncc_id, kho_id, ngay_dat, ngay_du_kien, trang_thai, tien_hang, tien_thue, tong_tien,
      ghi_chu, phien_ban, nguoi_tao, ngay_tao) VALUES (?, ?, ?, ?, ?, 'NHAP', ?, ?, ?, ?, 1, ?, ?)`,
    [so, dau.ncc_id, dau.kho_id, dau.ngay_dat, dau.ngay_du_kien, tien.tien_hang, tien.tien_thue, tien.tong_tien, dau.ghi_chu, nd.id, bayGio()]);
  ghiDongPO(db, lastId, dong);
  ghiLog(db, nd, 'TAO', 'don_mua', lastId, so, null, { ...dau, ...tien, so_dong: dong.length });
  return tra(201, chiTietPO(db, nd, lastId));
}

const motPO = (db, nd, b, [so]) => tra(200, chiTietPO(db, nd, timPO(db, so).id));

function suaPO(db, nd, b, [so]) {
  const po = timPO(db, so);
  LUAT_PO.sua(db, nd, po);
  kiemPhienBan(po, b, true);
  const dau = docDauPO(db, b, po);
  const dong = b.dong !== undefined ? docDongPO(db, b) : db.all('SELECT san_pham_id, so_luong, don_gia, thue_vat FROM don_mua_dong WHERE don_mua_id = ?', [po.id]);
  const tien = tinhTien(db, dong);
  const truoc = { ncc_id: po.ncc_id, kho_id: po.kho_id, ngay_dat: po.ngay_dat, ngay_du_kien: po.ngay_du_kien, ghi_chu: po.ghi_chu, tong_tien: po.tong_tien, trang_thai: po.trang_thai };
  db.run(`UPDATE don_mua SET ncc_id = ?, kho_id = ?, ngay_dat = ?, ngay_du_kien = ?, ghi_chu = ?, tien_hang = ?, tien_thue = ?, tong_tien = ?,
      trang_thai = 'NHAP', ly_do = NULL, phien_ban = phien_ban + 1, ngay_sua = ? WHERE id = ?`,
    [dau.ncc_id, dau.kho_id, dau.ngay_dat, dau.ngay_du_kien, dau.ghi_chu, tien.tien_hang, tien.tien_thue, tien.tong_tien, bayGio(), po.id]);
  if (b.dong !== undefined) ghiDongPO(db, po.id, dong);
  ghiLog(db, nd, 'SUA', 'don_mua', po.id, so, truoc, { ...dau, tong_tien: tien.tong_tien, trang_thai: 'NHAP' });
  return tra(200, chiTietPO(db, nd, po.id));
}

function doiTrangThaiPO(thaoTac, trangThaiMoi, hanhDong, { canLyDo = false } = {}) {
  return (db, nd, b, [so]) => {
    const po = timPO(db, so);
    LUAT_PO[thaoTac](db, nd, po);
    kiemPhienBan(po, b, false);
    const lyDo = canLyDo ? chuoi(b.ly_do, 'ly_do', { batBuoc: true, toiDa: 500 }) : null;
    const them = trangThaiMoi === 'DA_DUYET' ? ', nguoi_duyet = ?, ngay_duyet = ?' : '';
    const ts = trangThaiMoi === 'DA_DUYET' ? [nd.id, bayGio()] : [];
    db.run(`UPDATE don_mua SET trang_thai = ?, ly_do = ?, phien_ban = phien_ban + 1, ngay_sua = ?${them} WHERE id = ?`,
      [trangThaiMoi, lyDo ?? po.ly_do, bayGio(), ...ts, po.id]);
    ghiLog(db, nd, hanhDong, 'don_mua', po.id, so, { trang_thai: po.trang_thai }, { trang_thai: trangThaiMoi }, lyDo);
    return tra(200, chiTietPO(db, nd, po.id));
  };
}

function capNhatTrangThaiNhan(db, nd, poId, ghiChu) {
  const po = db.get('SELECT * FROM don_mua WHERE id = ?', [poId]);
  const r = db.get('SELECT SUM(da_nhan) AS da, SUM(CASE WHEN da_nhan >= so_luong THEN 0 ELSE 1 END) AS thieu FROM don_mua_dong WHERE don_mua_id = ?', [poId]);
  const moi = !r.da ? 'DA_DUYET' : r.thieu ? 'NHAN_MOT_PHAN' : 'HOAN_THANH';
  db.run('UPDATE don_mua SET trang_thai = ?, phien_ban = phien_ban + 1, ngay_sua = ? WHERE id = ?', [moi, bayGio(), poId]);
  if (moi !== po.trang_thai) ghiLog(db, nd, 'DOI_TRANG_THAI', 'don_mua', poId, po.so_ct, { trang_thai: po.trang_thai }, { trang_thai: moi }, ghiChu);
}

function nhanHang(db, nd, b, [so]) {
  const po = timPO(db, so);
  LUAT_PO.nhan_hang(db, nd, po);
  kiemPhienBan(po, b, false);
  if (!Array.isArray(b.dong) || !b.dong.length) throw loi(400, 'Cần danh sách dong: [{ "dong_id": ..., "so_luong": ... }]');
  const ngayCt = ngayChungTu(b);
  if (ngayCt < po.ngay_dat) throw loi(400, 'ngay_ct không được trước ngày đặt hàng');
  const dongPO = Object.fromEntries(db.all('SELECT l.*, s.ma FROM don_mua_dong l JOIN san_pham s ON s.id = l.san_pham_id WHERE don_mua_id = ?', [po.id]).map(l => [l.id, l]));
  const daCo = new Set();
  const nhan = [];
  b.dong.forEach((d, i) => {
    const vt = `dong[${i}]`;
    if (!d || typeof d !== 'object') throw loi(400, `${vt} phải là object`);
    soNguyen(d.dong_id, `${vt}.dong_id`, { min: 1 });
    const l = dongPO[d.dong_id];
    if (!l) throw loi(400, `${vt}: dòng ${d.dong_id} không thuộc đơn ${so}`);
    if (daCo.has(l.id)) throw loi(400, `${vt}: dòng ${d.dong_id} bị lặp`);
    daCo.add(l.id);
    soNguyen(d.so_luong, `${vt}.so_luong`, { min: 0, max: 1_000_000 });
    // BUG CÀI SẴN: khi bật chế độ bug, cho nhận nhiều hơn số còn lại của dòng.
    if (d.so_luong > l.so_luong - l.da_nhan && !coBug(db)) {
      throw loi(400, `${vt}: ${l.ma} chỉ còn ${l.so_luong - l.da_nhan} chưa nhận, không nhận ${d.so_luong} được`);
    }
    if (d.so_luong > 0) nhan.push({ l, so_luong: d.so_luong });
  });
  if (!nhan.length) throw loi(400, 'Phải nhận ít nhất 1 sản phẩm (so_luong > 0)');
  const ct = taoPhieu(db, nd, { loai: 'NHAP_MUA', ngayCt, khoId: po.kho_id, donMuaId: po.id, ghiChu: chuoi(b.ghi_chu, 'ghi_chu', { toiDa: 500 }) });
  for (const { l, so_luong } of nhan) {
    db.run('INSERT INTO phieu_kho_dong (phieu_id, san_pham_id, don_mua_dong_id, so_luong) VALUES (?, ?, ?, ?)', [ct.id, l.san_pham_id, l.id, so_luong]);
    db.run('UPDATE don_mua_dong SET da_nhan = da_nhan + ? WHERE id = ?', [so_luong, l.id]);
    doiTon(db, l.san_pham_id, po.kho_id, so_luong, ct, `Nhập từ đơn mua ${so}`);
  }
  ghiLog(db, nd, 'TAO', 'phieu_kho', ct.id, ct.so_ct, null, { loai: 'NHAP_MUA', don_mua: so, dong: nhan.map(n => [n.l.ma, n.so_luong]) });
  ghiLog(db, nd, 'NHAN_HANG', 'don_mua', po.id, so, null, { phieu: ct.so_ct }, `Phiếu ${ct.so_ct}`);
  capNhatTrangThaiNhan(db, nd, po.id, `Phiếu ${ct.so_ct}`);
  return tra(201, { phieu: chiTietPhieu(db, ct.id), don_mua: chiTietPO(db, nd, po.id) });
}

function dsPO(db, nd, b, p, req) {
  const dk = [], ts = [];
  const q = String(req.query.q || '').trim();
  if (q) { dk.push('(d.so_ct LIKE ? OR n.ten LIKE ? OR n.ma LIKE ?)'); ts.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (req.query.trang_thai) {
    const ds = String(req.query.trang_thai).split(',').filter(t => TT_PO[t]);
    if (ds.length) { dk.push(`d.trang_thai IN (${ds.map(() => '?').join(',')})`); ts.push(...ds); }
  }
  if (req.query.ncc_id) { dk.push('d.ncc_id = ?'); ts.push(Number(req.query.ncc_id)); }
  if (req.query.kho_id) { dk.push('d.kho_id = ?'); ts.push(Number(req.query.kho_id)); }
  if (req.query.nguoi_tao) { dk.push('d.nguoi_tao = ?'); ts.push(Number(req.query.nguoi_tao)); }
  if (req.query.tu_ngay) { dk.push('d.ngay_dat >= ?'); ts.push(ngay(req.query.tu_ngay, 'tu_ngay')); }
  // BUG CÀI SẴN: khi bật chế độ bug, lọc "đến ngày" bỏ mất chính ngày cuối (dùng < thay vì <=).
  if (req.query.den_ngay) { dk.push(coBug(db) ? 'd.ngay_dat < ?' : 'd.ngay_dat <= ?'); ts.push(ngay(req.query.den_ngay, 'den_ngay')); }
  if (req.query.cho_toi_duyet === '1') {
    dk.push("d.trang_thai = 'CHO_DUYET' AND d.nguoi_tao != ?"); ts.push(nd.id);
    if (nd.vai_tro !== 'ADMIN') { dk.push('d.tong_tien <= ?'); ts.push(cauHinh(db).han_muc_duyet_po); }
  }
  const where = dk.length ? 'WHERE ' + dk.join(' AND ') : '';
  const order = { tong_tien_giam: 'd.tong_tien DESC, d.id DESC', ngay_dat_tang: 'd.ngay_dat, d.id', ngay_dat_giam: 'd.ngay_dat DESC, d.id DESC' }[req.query.sap_xep] || 'd.id DESC';
  const pt = phanTrang(req);
  const tu = 'FROM don_mua d JOIN nha_cung_cap n ON n.id = d.ncc_id JOIN kho k ON k.id = d.kho_id JOIN nguoi_dung nt ON nt.id = d.nguoi_tao';
  const total = db.get(`SELECT COUNT(*) AS n ${tu} ${where}`, ts).n;
  const items = db.all(`SELECT d.so_ct, d.ngay_dat, d.ngay_du_kien, d.trang_thai, d.tong_tien, n.ma AS ncc_ma, n.ten AS ncc_ten, k.ma AS kho_ma,
      nt.ho_ten AS ten_nguoi_tao ${tu} ${where} ORDER BY ${order} LIMIT ? OFFSET ?`, [...ts, pt.per_page, pt.offset]);
  items.forEach(i => { i.ten_trang_thai = TT_PO[i.trang_thai]; });
  return tra(200, { items, total, trang: pt.trang, per_page: pt.per_page, trang_thai: TT_PO });
}

// ---------- Nhật ký & tổng quan ----------
function dsNhatKy(db, nd, b, p, req) {
  const dk = [], ts = [];
  if (req.query.doi_tuong) { dk.push('l.doi_tuong = ?'); ts.push(req.query.doi_tuong); }
  if (req.query.ma) { dk.push('l.ma LIKE ?'); ts.push(`%${req.query.ma}%`); }
  if (req.query.nguoi_dung_id) { dk.push('l.nguoi_dung_id = ?'); ts.push(Number(req.query.nguoi_dung_id)); }
  if (req.query.hanh_dong) { dk.push('l.hanh_dong = ?'); ts.push(req.query.hanh_dong); }
  const where = dk.length ? 'WHERE ' + dk.join(' AND ') : '';
  const pt = phanTrang(req, 50);
  const total = db.get(`SELECT COUNT(*) AS n FROM nhat_ky l ${where}`, ts).n;
  const items = db.all(`SELECT l.id, l.thoi_gian, l.hanh_dong, l.doi_tuong, l.ma, l.truoc, l.sau, l.ghi_chu, n.ten_dang_nhap, n.ho_ten
    FROM nhat_ky l LEFT JOIN nguoi_dung n ON n.id = l.nguoi_dung_id ${where} ORDER BY l.thoi_gian DESC, l.id DESC LIMIT ? OFFSET ?`, [...ts, pt.per_page, pt.offset]);
  return tra(200, { items, total, trang: pt.trang, per_page: pt.per_page });
}

function tongQuan(db, nd) {
  const hanMuc = cauHinh(db).han_muc_duyet_po;
  const theoTrangThai = Object.fromEntries(Object.keys(TT_PO).map(k => [k, 0]));
  for (const r of db.all('SELECT trang_thai, COUNT(*) AS n FROM don_mua GROUP BY trang_thai')) theoTrangThai[r.trang_thai] = r.n;
  const choToiDuyet = ['MUA_HANG', 'ADMIN'].includes(nd.vai_tro)
    ? db.get(`SELECT COUNT(*) AS n FROM don_mua WHERE trang_thai = 'CHO_DUYET' AND nguoi_tao != ? ${nd.vai_tro === 'ADMIN' ? '' : 'AND tong_tien <= ' + hanMuc}`, [nd.id]).n
    : 0;
  const choNhan = db.get("SELECT COUNT(*) AS n FROM don_mua WHERE trang_thai IN ('DA_DUYET','NHAN_MOT_PHAN')").n;
  const duoiToiThieu = db.get(`SELECT COUNT(*) AS n FROM san_pham s WHERE s.hoat_dong = 1
    AND (SELECT COALESCE(SUM(so_luong), 0) FROM ton_kho t WHERE t.san_pham_id = s.id) < s.ton_toi_thieu`).n;
  const giaTriTon = db.get('SELECT COALESCE(SUM(t.so_luong * s.gia_mua), 0) AS n FROM ton_kho t JOIN san_pham s ON s.id = t.san_pham_id').n;
  const ganDay = db.all(`SELECT l.thoi_gian, l.hanh_dong, l.doi_tuong, l.ma, l.ghi_chu, n.ho_ten FROM nhat_ky l LEFT JOIN nguoi_dung n ON n.id = l.nguoi_dung_id
    WHERE l.hanh_dong NOT IN ('DANG_NHAP') ORDER BY l.thoi_gian DESC, l.id DESC LIMIT 12`);
  return tra(200, { don_mua_theo_trang_thai: theoTrangThai, cho_toi_duyet: choToiDuyet, cho_nhan_hang: choNhan,
    san_pham_duoi_toi_thieu: duoiToiThieu, gia_tri_ton_kho: giaTriTon, han_muc_duyet_po: hanMuc, che_do_bug: coBug(db) ? 1 : 0, gan_day: ganDay });
}

// ---------- Công cụ SQL ----------
// Quản trị chạy thẳng trên dữ liệu thật. Người khác chạy trên một BẢN SAO (đã che mật khẩu, xoá phiên):
// SELECT thoải mái, còn lệnh ghi chạy được nhưng không lưu — tránh một người làm hỏng dữ liệu cả team.
function chaySql(db, nd, b, p, req, ctx) {
  const sql = chuoi(b.sql, 'sql', { batBuoc: true, toiDa: 20000 });
  const laAdmin = nd.vai_tro === 'ADMIN';
  let raw = db.raw;
  if (!laAdmin) {
    raw = new ctx.SQL.Database(db.xuat());
    raw.run("UPDATE nguoi_dung SET mat_khau = '******'; DELETE FROM phien;");
  }
  try {
    const tong = () => raw.exec('SELECT total_changes()')[0].values[0][0];
    const truoc = tong();
    const ketQua = raw.exec(sql);
    const doi = tong() - truoc;
    if (laAdmin && doi) ghiLog(db, nd, 'SQL', 'he_thong', null, null, null, null, sql.slice(0, 500));
    return tra(200, { ket_qua: ketQua, so_dong_thay_doi: doi, chi_doc: !laAdmin });
  } catch (e) {
    return tra(400, { loi: e.message });
  } finally {
    if (!laAdmin) raw.close();
  }
}

// ---------- Bảng định tuyến ----------
// [method, đường, hàm, { congKhai }] — hàm nhận (db, nguoiDung, body, thamSoDuong, req, ctx)
const TUYEN = [
  ['POST', /^dang-nhap$/, dangNhap, { congKhai: true }],
  ['POST', /^dang-xuat$/, dangXuat],
  ['GET', /^toi$/, xemToi],
  ['PUT', /^toi\/mat-khau$/, doiMatKhau],
  ['GET', /^nguoi-dung$/, dsNguoiDung],
  ['POST', /^nguoi-dung$/, taoNguoiDung],
  ['PUT', /^nguoi-dung\/(\d+)$/, suaNguoiDung],
  ['GET', /^cau-hinh$/, xemCauHinh],
  ['PUT', /^cau-hinh$/, suaCauHinh],
  ['GET', /^tong-quan$/, tongQuan],
  ['GET', /^kho$/, dsDanhMuc('kho')],
  ['POST', /^kho$/, taoDanhMuc('kho')],
  ['GET', /^kho\/(\d+)$/, motDanhMuc('kho')],
  ['PUT', /^kho\/(\d+)$/, suaDanhMuc('kho')],
  ['GET', /^nha-cung-cap$/, dsDanhMuc('ncc')],
  ['POST', /^nha-cung-cap$/, taoDanhMuc('ncc')],
  ['GET', /^nha-cung-cap\/(\d+)$/, motDanhMuc('ncc')],
  ['PUT', /^nha-cung-cap\/(\d+)$/, suaDanhMuc('ncc')],
  ['GET', /^san-pham$/, dsDanhMuc('sp')],
  ['POST', /^san-pham$/, taoDanhMuc('sp')],
  ['GET', /^san-pham\/(\d+)$/, motDanhMuc('sp')],
  ['PUT', /^san-pham\/(\d+)$/, suaDanhMuc('sp')],
  ['GET', /^san-pham\/(\d+)\/the-kho$/, theKho],
  ['GET', /^ton-kho$/, dsTonKho],
  ['GET', /^phieu-kho$/, dsPhieu],
  ['POST', /^phieu-kho\/chuyen-kho$/, chuyenKho],
  ['POST', /^phieu-kho\/dieu-chinh$/, dieuChinh],
  ['GET', /^phieu-kho\/([^/]+)$/, motPhieu],
  ['POST', /^phieu-kho\/([^/]+)\/huy$/, huyPhieu],
  ['GET', /^don-mua$/, dsPO],
  ['POST', /^don-mua$/, taoPO],
  ['GET', /^don-mua\/([^/]+)$/, motPO],
  ['PUT', /^don-mua\/([^/]+)$/, suaPO],
  ['POST', /^don-mua\/([^/]+)\/gui-duyet$/, doiTrangThaiPO('gui_duyet', 'CHO_DUYET', 'GUI_DUYET')],
  ['POST', /^don-mua\/([^/]+)\/duyet$/, doiTrangThaiPO('duyet', 'DA_DUYET', 'DUYET')],
  ['POST', /^don-mua\/([^/]+)\/tu-choi$/, doiTrangThaiPO('tu_choi', 'TU_CHOI', 'TU_CHOI', { canLyDo: true })],
  ['POST', /^don-mua\/([^/]+)\/huy$/, doiTrangThaiPO('huy', 'DA_HUY', 'HUY', { canLyDo: true })],
  ['POST', /^don-mua\/([^/]+)\/nhan-hang$/, nhanHang],
  ['GET', /^nhat-ky$/, dsNhatKy],
  ['POST', /^sql$/, chaySql]
];

// req: { method, path (phần sau "api/"), query, headers (tên viết thường), body (chuỗi) }
// ctx: { SQL } — constructor của sql.js, cho công cụ SQL tạo bản sao.
function xuLy(db, req, ctx = {}) {
  const path = req.path.replace(/^\/+|\/+$/g, '');
  let khopDuong = false;
  for (const [method, re, fn, tuyChon = {}] of TUYEN) {
    const m = re.exec(path);
    if (!m) continue;
    khopDuong = true;
    if (method !== req.method) continue;
    const chay = () => {
      const nd = tuyChon.congKhai ? null : xacThuc(db, req.headers);
      const body = method === 'GET' ? {} : docBody(req);
      return fn(db, nd, body, m.slice(1).map(decodeURIComponent), req, ctx);
    };
    try {
      return method === 'GET' || fn === chaySql ? chay() : db.tx(chay);
    } catch (e) {
      if (e instanceof LoiApi) return tra(e.status, e.body);
      console.error(e);
      return tra(500, { loi: 'Lỗi máy chủ' });
    }
  }
  return khopDuong ? tra(405, { loi: `API này không nhận method ${req.method}` }) : tra(404, { loi: 'Không có API này' });
}

// ---------- Dữ liệu mẫu: chạy chính các nghiệp vụ ở trên với đồng hồ giả ----------
function napMau(db) {
  const ai = tdn => db.get('SELECT id, ten_dang_nhap, ho_ten, vai_tro FROM nguoi_dung WHERE ten_dang_nhap = ?', [tdn]);
  const [admin, mua1, mua2, kho1, kho2] = ['admin', 'mua1', 'mua2', 'kho1', 'kho2'].map(ai);
  const lam = (luc, fn, nd, b, so) => {
    dongHo = () => new Date(luc.replace(' ', 'T'));
    const kq = db.tx(() => fn(db, nd, b, so ? [so] : [], { query: {}, headers: {} }, {}));
    return kq.body;
  };
  const po = (luc, nd, ncc, kho, ngayDuKien, dong, ghiChu) =>
    lam(luc, taoPO, nd, { ncc_id: ncc, kho_id: kho, ngay_dat: luc.slice(0, 10), ngay_du_kien: ngayDuKien, ghi_chu: ghiChu,
      dong: dong.map(([sp, sl, gia]) => gia === undefined ? { san_pham_id: sp, so_luong: sl } : { san_pham_id: sp, so_luong: sl, don_gia: gia }) }).so_ct;
  const guiDuyet = doiTrangThaiPO('gui_duyet', 'CHO_DUYET', 'GUI_DUYET');
  const duyet = doiTrangThaiPO('duyet', 'DA_DUYET', 'DUYET');
  const tuChoi = doiTrangThaiPO('tu_choi', 'TU_CHOI', 'TU_CHOI', { canLyDo: true });
  const huy = doiTrangThaiPO('huy', 'DA_HUY', 'HUY', { canLyDo: true });
  const nhan = (luc, nd, so, soLuong) => {
    const dong = chiTietPO(db, null, timPO(db, so).id).dong;
    return lam(luc, nhanHang, nd, { ngay_ct: luc.slice(0, 10), dong: dong.map((l, i) => ({ dong_id: l.id, so_luong: soLuong === 'het' ? l.con_lai : soLuong[i] })) }, so).phieu.so_ct;
  };

  try {
    // Tồn đầu kỳ
    const dauKy = (kho, ds) => lam('2026-11-01 07:30:00', dieuChinh, kho === 1 ? kho1 : kho2,
      { kho_id: kho, ngay_ct: '2026-11-01', ly_do: 'Tồn đầu kỳ chuyển từ hệ thống cũ', dong: ds.map(([sp, sl]) => ({ san_pham_id: sp, so_luong: sl })) });
    dauKy(1, [[1, 340], [2, 120], [3, 25], [4, 60], [5, 3], [6, 40], [7, 75], [8, 55], [9, 30], [10, 42], [11, 160], [12, 12],
      [13, 35], [14, 22], [15, 14], [16, 6], [17, 28], [18, 9], [19, 4], [20, 1], [21, 3], [22, 1], [23, 26], [24, 30], [25, 18], [26, 12], [27, 25], [28, 6], [29, 2]]);
    dauKy(2, [[1, 280], [2, 90], [3, 12], [4, 45], [5, 4], [6, 25], [7, 40], [8, 30], [9, 20], [10, 35], [11, 120], [12, 8],
      [13, 18], [14, 10], [15, 6], [16, 2], [17, 22], [18, 12], [19, 2], [21, 2], [23, 15], [24, 22], [25, 40], [26, 9], [27, 18], [28, 3], [29, 1]]);

    // PO 1 — Hoàn thành: mua1 tạo, mua2 duyệt, kho1 nhận đủ
    const p1 = po('2026-11-03 09:00:00', mua1, 1, 1, '2026-11-07', [[1, 200], [2, 60], [3, 10]], 'Bổ sung giấy quý IV');
    lam('2026-11-03 09:10:00', guiDuyet, mua1, {}, p1);
    lam('2026-11-03 10:30:00', duyet, mua2, {}, p1);
    nhan('2026-11-06 14:00:00', kho1, p1, 'het');

    // PO 2 — Nhận một phần: mua2 tạo cho kho HCM, mua1 duyệt, kho2 nhận thiếu
    const p2 = po('2026-11-05 08:45:00', mua2, 2, 2, '2026-11-12', [[4, 40], [5, 20], [6, 30], [10, 25]]);
    lam('2026-11-05 08:50:00', guiDuyet, mua2, {}, p2);
    lam('2026-11-05 11:00:00', duyet, mua1, {}, p2);
    nhan('2026-11-11 15:20:00', kho2, p2, [40, 10, 30, 0]);

    // PO 3 — Đã duyệt, chờ nhận: đơn lớn (> 50tr) nên admin duyệt
    const p3 = po('2026-11-10 10:00:00', mua1, 3, 1, '2026-12-15', [[19, 15], [16, 10], [13, 40]], 'Trang bị phòng họp tầng 5');
    lam('2026-11-10 10:05:00', guiDuyet, mua1, {}, p3);
    lam('2026-11-10 16:40:00', duyet, admin, {}, p3);

    // PO 4 — Hoàn thành sau khi nhận hai lần, một phiếu nhầm số đã huỷ
    const p4 = po('2026-11-12 09:00:00', mua2, 5, 1, '2026-11-14', [[23, 30], [24, 20], [25, 40]]);
    lam('2026-11-12 09:05:00', guiDuyet, mua2, {}, p4);
    lam('2026-11-12 09:40:00', duyet, mua1, {}, p4);
    const nkSai = nhan('2026-11-14 10:00:00', kho1, p4, [30, 20, 4]);
    lam('2026-11-14 10:20:00', huyPhieu, kho1, { ly_do: 'Nhập nhầm: nước suối nhận 40 thùng, gõ thành 4' }, nkSai);
    nhan('2026-11-14 10:25:00', kho1, p4, 'het');

    // PO 5 — Từ chối
    const p5 = po('2026-11-17 13:00:00', mua1, 6, 2, '2026-11-20', [[7, 100, 31000], [8, 80]], 'Giá bìa còng NCC mới báo');
    lam('2026-11-17 13:05:00', guiDuyet, mua1, {}, p5);
    lam('2026-11-17 15:30:00', tuChoi, mua2, { ly_do: 'Giá bìa còng cao hơn NCC-002 khoảng 10%, xin báo giá lại' }, p5);

    // PO 6 — Đã huỷ sau khi duyệt
    const p6 = po('2026-11-19 08:30:00', mua2, 4, 2, '2026-11-25', [[18, 20], [17, 30]]);
    lam('2026-11-19 08:35:00', guiDuyet, mua2, {}, p6);
    lam('2026-11-19 09:00:00', duyet, mua1, {}, p6);
    lam('2026-11-20 10:00:00', huy, mua2, { ly_do: 'Phòng IT đã tự mua, không cần nữa' }, p6);

    // PO 7 — Đã duyệt, đơn trộn VAT 8% và 10%
    const p7 = po('2026-11-24 09:15:00', mua1, 5, 2, '2026-12-10', [[25, 30], [23, 20], [27, 40]], 'Pantry văn phòng HCM tháng 12');
    lam('2026-11-24 09:20:00', guiDuyet, mua1, {}, p7);
    lam('2026-11-24 10:00:00', duyet, mua2, {}, p7);

    // PO 8, 9 — Chờ duyệt: một đơn nhỏ, một đơn vượt hạn mức
    const p8 = po('2026-12-01 10:00:00', mua1, 2, 1, '2026-12-09', [[4, 30], [6, 20], [12, 10]]);
    lam('2026-12-01 10:02:00', guiDuyet, mua1, {}, p8);
    const p9 = po('2026-12-02 14:00:00', mua2, 3, 2, '2026-12-20', [[20, 10], [21, 30], [22, 3]], 'Thay máy in chi nhánh HCM');
    lam('2026-12-02 14:05:00', guiDuyet, mua2, {}, p9);

    // PO 10 — Chờ duyệt: tiền hàng 48tr (dưới hạn mức) nhưng cộng VAT thành 52,8tr (vượt)
    const p10 = po('2026-12-03 11:00:00', mua2, 7, 1, '2026-12-18', [[28, 20, 890000], [29, 20, 1510000]], 'Nội thất phòng mới');
    lam('2026-12-03 11:05:00', guiDuyet, mua2, {}, p10);

    // PO 11, 12 — Nháp
    po('2026-12-04 16:00:00', mua1, 1, 2, null, [[1, 150], [2, 50]]);
    po('2026-12-05 09:30:00', mua2, 4, 1, '2026-12-12', [[14, 15], [13, 15]], 'Chờ xác nhận số lượng với phòng IT');

    // Chuyển kho, một phiếu đã huỷ
    lam('2026-11-21 08:00:00', chuyenKho, kho1, { kho_id: 1, kho_den_id: 2, ngay_ct: '2026-11-21', ghi_chu: 'Điều hàng cho HCM', dong: [{ san_pham_id: 1, so_luong: 80 }, { san_pham_id: 19, so_luong: 1 }] });
    const ckSai = lam('2026-11-26 09:00:00', chuyenKho, kho2, { kho_id: 2, kho_den_id: 1, ngay_ct: '2026-11-26', dong: [{ san_pham_id: 25, so_luong: 10 }] }).so_ct;
    lam('2026-11-26 09:30:00', huyPhieu, kho2, { ly_do: 'Tạo nhầm chiều chuyển' }, ckSai);

    // Kiểm kê cuối tháng
    lam('2026-11-30 17:00:00', dieuChinh, kho1, { kho_id: 1, ngay_ct: '2026-11-30', ly_do: 'Kiểm kê tháng 11: hụt, hỏng', dong: [{ san_pham_id: 11, so_luong: -6 }, { san_pham_id: 9, so_luong: -2 }, { san_pham_id: 17, so_luong: 1 }] });

    // Một ít hoạt động danh mục để nhật ký có đủ loại
    lam('2026-11-15 11:00:00', suaDanhMuc('sp'), mua1, { gia_mua: 64000 }, '1');
    lam('2026-11-28 15:00:00', suaDanhMuc('ncc'), admin, { sdt: '0281234099' }, '5');

    db.run("DELETE FROM nhat_ky WHERE hanh_dong = 'DANG_NHAP'");
  } finally {
    dongHo = () => new Date();
  }
}

module.exports = { VAI_TRO, TT_PO, moDb, xuLy, xacThuc, ghiLog };

// Lõi API của "Tiệm Tập Sự" — dùng chung cho hai cách chạy:
//   • trong trình duyệt: sw.js (service worker) gọi file này;
//   • trên máy: may-chu.js (Node) gọi file này.
// Nhờ vậy hai bản hành xử giống hệt nhau, kể cả các bug.
//
// ⚠️ Các chỗ đánh dấu "BUG CÀI SẴN" là cố tình. Đừng sửa — bài thực hành dựa vào chúng,
// và tests/thuc-hanh.spec.js kiểm rằng chúng vẫn còn.
(function (goc) {
  'use strict';

  // Tăng số này khi đổi dữ liệu gốc → trình duyệt của người học tự nạp lại dữ liệu mới.
  const PHIEN_BAN = 1;
  const MOI_TRANG = 6;

  // ---------- Bọc sql.js cho dễ dùng ----------
  const sach = v => v === undefined ? null : typeof v === 'boolean' ? Number(v)
    : v !== null && typeof v === 'object' ? JSON.stringify(v) : v;

  function boc(raw) {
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
      xuat: () => raw.export()
    };
  }

  // bytes: dữ liệu đã lưu lần trước (nếu có). Không có thì nạp từ file SQL gốc.
  function moDb(SQL, bytes, seedSql) {
    if (bytes) return boc(new SQL.Database(bytes));
    const raw = new SQL.Database();
    raw.exec(seedSql);
    return boc(raw);
  }

  // ---------- Tiện ích ----------
  const pad = n => String(n).padStart(2, '0');
  const bayGio = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  const taoToken = () => Array.from(goc.crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

  class LoiApi extends Error {
    constructor(status, body) { super(body.loi); this.status = status; this.body = body; }
  }
  const loi = (status, thongBao) => new LoiApi(status, { loi: thongBao });
  const tra = (status, body) => ({ status, body });

  function docBody(req) {
    if (!req.body) return {};
    try {
      const b = JSON.parse(req.body);
      if (b === null || typeof b !== 'object' || Array.isArray(b)) throw 0;
      return b;
    } catch { throw loi(400, 'Body phải là JSON dạng object, ví dụ {"email": "..."}'); }
  }

  function canDangNhap(db, req) {
    const m = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
    if (!m) throw loi(401, 'Chưa đăng nhập — thiếu header Authorization: Bearer <token>');
    const kh = db.get('SELECT k.* FROM phien p JOIN khach_hang k ON k.id = p.khach_id WHERE p.token = ?', [m[1]]);
    if (!kh) throw loi(401, 'Token không hợp lệ hoặc đã hết hạn');
    return kh;
  }

  // ---------- Tài khoản ----------
  function dangNhap(db, req) {
    const { email, mat_khau } = docBody(req);
    if (!email || !mat_khau) throw loi(400, 'Thiếu email hoặc mật khẩu');
    const kh = db.get('SELECT id, ho_ten, email FROM khach_hang WHERE email = ? AND mat_khau = ?', [email, mat_khau]);
    if (!kh) throw loi(401, 'Email hoặc mật khẩu không đúng');
    const token = taoToken();
    db.run('INSERT INTO phien (token, khach_id, tao_luc) VALUES (?, ?, ?)', [token, kh.id, bayGio()]);
    return tra(200, { token, khach: kh });
  }

  function dangKy(db, req) {
    const { ho_ten, email, mat_khau, sdt } = docBody(req);
    if (!ho_ten || !email || !mat_khau) throw loi(400, 'Cần đủ ho_ten, email và mat_khau');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw loi(400, 'Email không đúng định dạng');
    if (String(mat_khau).length < 6) throw loi(400, 'Mật khẩu cần ít nhất 6 ký tự');
    // BUG CÀI SẴN: không kiểm email đã tồn tại → đăng ký trùng email vẫn thành công
    // (database cũng không có ràng buộc UNIQUE để chặn).
    const { lastId } = db.run('INSERT INTO khach_hang (ho_ten, email, mat_khau, sdt, ngay_tao) VALUES (?, ?, ?, ?, ?)',
      [ho_ten, email, mat_khau, sdt ?? null, bayGio()]);
    return tra(201, { id: lastId, ho_ten, email });
  }

  function xemToi(db, req) {
    const kh = canDangNhap(db, req);
    return tra(200, { id: kh.id, ho_ten: kh.ho_ten, email: kh.email, sdt: kh.sdt, ngay_tao: kh.ngay_tao });
  }

  function suaToi(db, req) {
    const kh = canDangNhap(db, req);
    const b = docBody(req);
    if (b.ho_ten !== undefined && !String(b.ho_ten).trim()) throw loi(400, 'Họ tên không được để trống');
    const hoTen = b.ho_ten !== undefined ? String(b.ho_ten).trim() : kh.ho_ten;
    // BUG CÀI SẴN: chỉ lưu họ tên, bỏ qua số điện thoại — nhưng response vẫn trả lại sdt mới
    // như thể đã lưu. Tải lại trang (GET /toi) mới thấy sdt cũ.
    db.run('UPDATE khach_hang SET ho_ten = ? WHERE id = ?', [hoTen, kh.id]);
    return tra(200, { id: kh.id, ho_ten: hoTen, email: kh.email, sdt: b.sdt !== undefined ? b.sdt : kh.sdt, ngay_tao: kh.ngay_tao });
  }

  // ---------- Sản phẩm ----------
  function danhMuc(db) {
    return tra(200, { items: db.all("SELECT danh_muc AS ten, COUNT(*) AS so_luong FROM san_pham WHERE dang_ban = 1 GROUP BY danh_muc ORDER BY danh_muc") });
  }

  function dsSanPham(db, req) {
    const q = String(req.query.q || '').trim();
    const dm = req.query.danh_muc;
    const trang = Math.max(1, parseInt(req.query.trang, 10) || 1);
    const dk = [], p = [];
    if (q) {
      // BUG CÀI SẴN: khi có từ khoá thì quên điều kiện dang_ban = 1 → sản phẩm đã ngừng bán
      // không có trong danh sách, nhưng lại hiện ra khi tìm kiếm.
      dk.push('ten LIKE ?'); p.push(`%${q}%`);
    } else {
      dk.push('dang_ban = 1');
    }
    if (dm) { dk.push('danh_muc = ?'); p.push(dm); }
    const where = 'WHERE ' + dk.join(' AND ');
    const order = { gia_tang: 'gia ASC, id', gia_giam: 'gia DESC, id' }[req.query.sap_xep] || 'id';
    const total = db.get(`SELECT COUNT(*) AS n FROM san_pham ${where}`, p).n;
    const items = db.all(`SELECT id, ten, danh_muc, gia, ton_kho, dang_ban FROM san_pham ${where} ORDER BY ${order} LIMIT ? OFFSET ?`,
      [...p, MOI_TRANG, (trang - 1) * MOI_TRANG]);
    return tra(200, { items, total, trang, per_page: MOI_TRANG });
  }

  function motSanPham(db, req, [id]) {
    // BUG CÀI SẴN: ghép thẳng id vào câu SQL thay vì dùng tham số.
    //   /san-pham/abc        → 500 và lộ nguyên câu SQL + thông báo lỗi của database
    //   /san-pham/0 OR 1=1   → SQL injection, vẫn trả về một sản phẩm
    const sql = `SELECT id, ten, danh_muc, gia, ton_kho, dang_ban FROM san_pham WHERE id = ${id}`;
    let sp;
    try { sp = db.get(sql); } catch (e) { return tra(500, { loi: e.message, truy_van: sql }); }
    if (!sp) throw loi(404, 'Không tìm thấy sản phẩm');
    return tra(200, sp);
  }

  // ---------- Giỏ hàng ----------
  const gioCua = (db, khachId) => {
    const items = db.all(`SELECT g.id, g.san_pham_id, s.ten, s.gia, g.so_luong, s.gia * g.so_luong AS thanh_tien
      FROM gio_hang g JOIN san_pham s ON s.id = g.san_pham_id WHERE g.khach_id = ? ORDER BY g.id`, [khachId]);
    return { items, tong: items.reduce((t, i) => t + (Number(i.thanh_tien) || 0), 0) };
  };

  function xemGio(db, req) {
    return tra(200, gioCua(db, canDangNhap(db, req).id));
  }

  function themGio(db, req) {
    const kh = canDangNhap(db, req);
    const b = docBody(req);
    if (b.san_pham_id === undefined) throw loi(400, 'Thiếu san_pham_id');
    const sp = db.get('SELECT * FROM san_pham WHERE id = ?', [b.san_pham_id]);
    if (!sp) throw loi(404, 'Không tìm thấy sản phẩm');
    if (!sp.dang_ban) throw loi(400, 'Sản phẩm đã ngừng bán');
    // BUG CÀI SẴN: không kiểm số lượng — 0, số âm, chữ, hay vượt tồn kho đều được nhận.
    // (Trong khi PATCH /gio-hang/:id lại kiểm đủ. Hai API cùng việc mà luật khác nhau.)
    const soLuong = b.so_luong === undefined ? 1 : b.so_luong;
    const cu = db.get('SELECT * FROM gio_hang WHERE khach_id = ? AND san_pham_id = ?', [kh.id, sp.id]);
    if (cu) {
      db.run('UPDATE gio_hang SET so_luong = so_luong + ? WHERE id = ?', [soLuong, cu.id]);
      return tra(201, db.get('SELECT id, san_pham_id, so_luong FROM gio_hang WHERE id = ?', [cu.id]));
    }
    const { lastId } = db.run('INSERT INTO gio_hang (khach_id, san_pham_id, so_luong) VALUES (?, ?, ?)', [kh.id, sp.id, soLuong]);
    return tra(201, { id: lastId, san_pham_id: sp.id, so_luong: soLuong });
  }

  function suaGio(db, req, [id]) {
    const kh = canDangNhap(db, req);
    const dong = db.get('SELECT g.*, s.ton_kho FROM gio_hang g JOIN san_pham s ON s.id = g.san_pham_id WHERE g.id = ? AND g.khach_id = ?', [Number(id), kh.id]);
    if (!dong) throw loi(404, 'Không có dòng này trong giỏ của bạn');
    const { so_luong } = docBody(req);
    if (!Number.isInteger(so_luong) || so_luong < 1) throw loi(400, 'Số lượng phải là số nguyên từ 1 trở lên');
    if (so_luong > dong.ton_kho) throw loi(400, `Chỉ còn ${Math.max(0, dong.ton_kho)} sản phẩm`);
    db.run('UPDATE gio_hang SET so_luong = ? WHERE id = ?', [so_luong, dong.id]);
    return tra(200, { id: dong.id, san_pham_id: dong.san_pham_id, so_luong });
  }

  function xoaGio(db, req, [id]) {
    const kh = canDangNhap(db, req);
    const { changes } = db.run('DELETE FROM gio_hang WHERE id = ? AND khach_id = ?', [Number(id), kh.id]);
    if (!changes) throw loi(404, 'Không có dòng này trong giỏ của bạn');
    return tra(200, { da_xoa: true });
  }

  // ---------- Đơn hàng ----------
  function datDon(db, req) {
    const kh = canDangNhap(db, req);
    const b = docBody(req);
    const gio = gioCua(db, kh.id);
    if (!gio.items.length) throw loi(400, 'Giỏ hàng trống');
    let ma = null, giam = 0;
    if (b.ma_giam_gia) {
      ma = String(b.ma_giam_gia).trim();
      const mgg = db.get('SELECT * FROM ma_giam_gia WHERE ma = ?', [ma]);
      if (!mgg) throw loi(400, 'Mã giảm giá không tồn tại');
      if (mgg.con_lai <= 0) throw loi(400, 'Mã giảm giá đã hết lượt dùng');
      // BUG CÀI SẴN: không kiểm het_han → mã đã hết hạn vẫn được giảm giá.
      giam = Math.round(gio.tong * mgg.phan_tram / 100);
      db.run('UPDATE ma_giam_gia SET con_lai = con_lai - 1 WHERE ma = ?', [ma]);
    }
    const ngay = bayGio();
    const { lastId } = db.run(`INSERT INTO don_hang (ma_don, khach_id, trang_thai, tam_tinh, giam_gia, tong_tien, ma_giam_gia, ngay_tao)
      VALUES ('', ?, 'CHO_XAC_NHAN', ?, ?, ?, ?, ?)`, [kh.id, gio.tong, giam, gio.tong - giam, ma, ngay]);
    const maDon = `DH-${1000 + lastId}`;
    db.run('UPDATE don_hang SET ma_don = ? WHERE id = ?', [maDon, lastId]);
    for (const i of gio.items) {
      db.run('INSERT INTO chi_tiet_don (don_id, san_pham_id, so_luong, don_gia) VALUES (?, ?, ?, ?)', [lastId, i.san_pham_id, i.so_luong, i.gia]);
      // BUG CÀI SẴN: trừ kho mà không kiểm còn đủ hàng không → tồn kho có thể âm.
      db.run('UPDATE san_pham SET ton_kho = ton_kho - ? WHERE id = ?', [i.so_luong, i.san_pham_id]);
    }
    db.run('DELETE FROM gio_hang WHERE khach_id = ?', [kh.id]);
    return tra(201, { ma_don: maDon, trang_thai: 'CHO_XAC_NHAN', tam_tinh: gio.tong, giam_gia: giam, tong_tien: gio.tong - giam, ngay_tao: ngay });
  }

  function dsDon(db, req) {
    const kh = canDangNhap(db, req);
    // BUG CÀI SẴN: LIMIT 5 — chỉ trả 5 đơn mới nhất, không báo còn đơn nào khác.
    return tra(200, {
      items: db.all(`SELECT d.ma_don, d.trang_thai, d.tong_tien, d.ngay_tao,
        (SELECT COUNT(*) FROM chi_tiet_don c WHERE c.don_id = d.id) AS so_mon
        FROM don_hang d WHERE d.khach_id = ? ORDER BY d.ngay_tao DESC LIMIT 5`, [kh.id])
    });
  }

  function motDon(db, req, [maDon]) {
    canDangNhap(db, req);
    // BUG CÀI SẴN: chỉ cần đăng nhập là xem được BẤT KỲ đơn nào — không kiểm đơn có phải của mình không.
    const d = db.get('SELECT * FROM don_hang WHERE ma_don = ?', [maDon]);
    if (!d) throw loi(404, 'Không tìm thấy đơn hàng');
    const chiTiet = db.all(`SELECT c.san_pham_id, s.ten, c.so_luong, c.don_gia, c.so_luong * c.don_gia AS thanh_tien
      FROM chi_tiet_don c JOIN san_pham s ON s.id = c.san_pham_id WHERE c.don_id = ? ORDER BY c.id`, [d.id]);
    return tra(200, {
      ma_don: d.ma_don, khach_id: d.khach_id, trang_thai: d.trang_thai, tam_tinh: d.tam_tinh, giam_gia: d.giam_gia,
      tong_tien: d.tong_tien, ma_giam_gia: d.ma_giam_gia, ngay_tao: d.ngay_tao, chi_tiet: chiTiet
    });
  }

  function huyDon(db, req, [maDon]) {
    const kh = canDangNhap(db, req);
    const d = db.get('SELECT * FROM don_hang WHERE ma_don = ? AND khach_id = ?', [maDon, kh.id]);
    if (!d) throw loi(404, 'Không tìm thấy đơn hàng của bạn');
    if (d.trang_thai === 'DA_HUY') throw loi(400, 'Đơn này đã huỷ trước đó');
    // BUG CÀI SẴN (2 bug):
    //   1. Quy tắc: chỉ đơn CHO_XAC_NHAN mới được huỷ. Ở đây đơn đang giao, đã giao vẫn huỷ được.
    //   2. Huỷ đơn nhưng không cộng trả số lượng vào tồn kho.
    db.run("UPDATE don_hang SET trang_thai = 'DA_HUY' WHERE id = ?", [d.id]);
    return tra(200, { ma_don: d.ma_don, trang_thai: 'DA_HUY' });
  }

  // ---------- Bảng định tuyến ----------
  const TUYEN = [
    ['POST', /^dang-nhap$/, dangNhap],
    ['POST', /^dang-ky$/, dangKy],
    ['GET', /^toi$/, xemToi],
    ['PUT', /^toi$/, suaToi],
    ['GET', /^danh-muc$/, danhMuc],
    ['GET', /^san-pham$/, dsSanPham],
    ['GET', /^san-pham\/(.+)$/, motSanPham],
    ['GET', /^gio-hang$/, xemGio],
    ['POST', /^gio-hang$/, themGio],
    ['PATCH', /^gio-hang\/([^/]+)$/, suaGio],
    ['DELETE', /^gio-hang\/([^/]+)$/, xoaGio],
    ['GET', /^don-hang$/, dsDon],
    ['POST', /^don-hang$/, datDon],
    ['GET', /^don-hang\/([^/]+)$/, motDon],
    ['POST', /^don-hang\/([^/]+)\/huy$/, huyDon]
  ];

  // req: { method, path (phần sau "api/"), query (object), headers (object, tên viết thường), body (chuỗi) }
  function xuLy(db, req) {
    const path = req.path.replace(/^\/+|\/+$/g, '');
    let khopDuong = false;
    for (const [method, re, fn] of TUYEN) {
      const m = re.exec(path);
      if (!m) continue;
      khopDuong = true;
      if (method !== req.method) continue;
      try {
        return fn(db, req, m.slice(1).map(decodeURIComponent));
      } catch (e) {
        if (e instanceof LoiApi) return tra(e.status, e.body);
        return tra(500, { loi: 'Lỗi máy chủ' });
      }
    }
    return khopDuong ? tra(405, { loi: `API này không nhận method ${req.method}` }) : tra(404, { loi: 'Không có API này' });
  }

  // Dùng cho trang "Công cụ SQL": chạy câu SQL bất kỳ, trả mọi bảng kết quả.
  function chayLenh(db, sql) {
    const tongThayDoi = () => db.raw.exec('SELECT total_changes()')[0].values[0][0];
    try {
      const truoc = tongThayDoi();
      const ketQua = db.raw.exec(String(sql || ''));
      return tra(200, { ket_qua: ketQua, so_dong_thay_doi: tongThayDoi() - truoc });
    } catch (e) {
      return tra(400, { loi: e.message });
    }
  }

  const api = { PHIEN_BAN, moDb, xuLy, chayLenh };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else goc.CuaHang = api;
})(typeof self !== 'undefined' ? self : globalThis);

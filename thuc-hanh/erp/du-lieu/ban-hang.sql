-- Giai đoạn 2 của "ERP Tập Sự": Bán hàng (khách hàng, đơn bán, xuất kho, hoá đơn).
-- File này chạy SAU erp.sql, và chạy lại được nhiều lần (IF NOT EXISTS / OR IGNORE):
-- server mở một dữ liệu cũ của giai đoạn 1 thì tự nâng cấp bằng chính file này (xem nangCap trong api.js).
-- Toàn bộ tên người, công ty, mã số thuế đều là BỊA.

CREATE TABLE IF NOT EXISTS khach_hang (
  id          INTEGER PRIMARY KEY,
  ma          TEXT NOT NULL UNIQUE,
  ten         TEXT NOT NULL,
  ma_so_thue  TEXT,                        -- khách lẻ không có
  sdt         TEXT,
  email       TEXT,
  dia_chi     TEXT,
  hoat_dong   INTEGER NOT NULL DEFAULT 1
);

-- trang_thai: NHAP → DA_XAC_NHAN → GIAO_MOT_PHAN → DA_GIAO → HOAN_THANH (đã lập hoá đơn đủ); DA_HUY
CREATE TABLE IF NOT EXISTS don_ban (
  id              INTEGER PRIMARY KEY,
  so_ct           TEXT NOT NULL UNIQUE,
  khach_hang_id   INTEGER NOT NULL REFERENCES khach_hang(id),
  kho_id          INTEGER NOT NULL REFERENCES kho(id),      -- kho xuất hàng
  ngay_dat        TEXT NOT NULL,
  ngay_giao       TEXT,                                     -- ngày hẹn giao
  trang_thai      TEXT NOT NULL CHECK (trang_thai IN ('NHAP','DA_XAC_NHAN','GIAO_MOT_PHAN','DA_GIAO','HOAN_THANH','DA_HUY')),
  tien_hang_goc   INTEGER NOT NULL,          -- Σ SL × đơn giá, trước chiết khấu
  tien_ck         INTEGER NOT NULL,          -- Σ tiền chiết khấu
  tien_hang       INTEGER NOT NULL,          -- sau chiết khấu = tien_hang_goc − tien_ck
  tien_thue       INTEGER NOT NULL,
  tong_tien       INTEGER NOT NULL,
  ghi_chu         TEXT,
  ly_do           TEXT,                      -- lý do huỷ
  phien_ban       INTEGER NOT NULL DEFAULT 1,
  nguoi_tao       INTEGER NOT NULL REFERENCES nguoi_dung(id),
  ngay_tao        TEXT NOT NULL,
  nguoi_xac_nhan  INTEGER REFERENCES nguoi_dung(id),
  ngay_xac_nhan   TEXT,
  ngay_sua        TEXT
);

CREATE TABLE IF NOT EXISTS don_ban_dong (
  id           INTEGER PRIMARY KEY,
  don_ban_id   INTEGER NOT NULL REFERENCES don_ban(id),
  san_pham_id  INTEGER NOT NULL REFERENCES san_pham(id),
  so_luong     INTEGER NOT NULL,
  don_gia      INTEGER NOT NULL,
  chiet_khau   INTEGER NOT NULL DEFAULT 0,  -- % trên dòng, 0–50
  thue_vat     INTEGER NOT NULL,
  da_xuat      INTEGER NOT NULL DEFAULT 0,
  da_lap_hd    INTEGER NOT NULL DEFAULT 0
);

-- Hoá đơn chụp lại tên, MST, địa chỉ khách ở thời điểm lập: sửa khách hàng sau đó không làm đổi hoá đơn.
CREATE TABLE IF NOT EXISTS hoa_don (
  id             INTEGER PRIMARY KEY,
  so_ct          TEXT NOT NULL UNIQUE,
  don_ban_id     INTEGER NOT NULL REFERENCES don_ban(id),
  khach_hang_id  INTEGER NOT NULL REFERENCES khach_hang(id),
  ten_kh         TEXT NOT NULL,
  mst_kh         TEXT,
  dia_chi_kh     TEXT,
  ngay_hd        TEXT NOT NULL,
  tien_hang      INTEGER NOT NULL,           -- sau chiết khấu
  tien_thue      INTEGER NOT NULL,
  tong_tien      INTEGER NOT NULL,
  trang_thai     TEXT NOT NULL CHECK (trang_thai IN ('DA_PHAT_HANH','DA_HUY')),
  nguoi_tao      INTEGER NOT NULL REFERENCES nguoi_dung(id),
  ngay_tao       TEXT NOT NULL,
  nguoi_huy      INTEGER REFERENCES nguoi_dung(id),
  ngay_huy       TEXT,
  ly_do_huy      TEXT
);

CREATE TABLE IF NOT EXISTS hoa_don_dong (
  id               INTEGER PRIMARY KEY,
  hoa_don_id       INTEGER NOT NULL REFERENCES hoa_don(id),
  don_ban_dong_id  INTEGER NOT NULL REFERENCES don_ban_dong(id),
  san_pham_id      INTEGER NOT NULL REFERENCES san_pham(id),
  so_luong         INTEGER NOT NULL,
  don_gia          INTEGER NOT NULL,
  chiet_khau       INTEGER NOT NULL,
  thue_vat         INTEGER NOT NULL,
  thanh_tien       INTEGER NOT NULL,         -- sau chiết khấu
  tien_thue        INTEGER NOT NULL
);

-- ---------- Cấu hình ----------
INSERT OR IGNORE INTO cau_hinh (khoa, gia_tri) VALUES
  ('chiet_khau_toi_da', '10');              -- đơn bán có dòng chiết khấu trên mức này (%) chỉ Quản trị được xác nhận

-- ---------- Người dùng ----------
INSERT OR IGNORE INTO nguoi_dung (id, ten_dang_nhap, ho_ten, mat_khau, vai_tro, hoat_dong, ngay_tao) VALUES
  (9, 'ban2', 'Phan Thị Ngọc', '123456', 'BAN_HANG', 1, '2026-10-01 08:00:00');

-- ---------- Khách hàng ----------
INSERT OR IGNORE INTO khach_hang (id, ma, ten, ma_so_thue, sdt, email, dia_chi, hoat_dong) VALUES
  ( 1, 'KH-001', 'Công ty CP Phần Mềm Mây Trắng (bịa)',      '0109000001',    '0241235001', 'muahang@maytrang.vd',  'Cầu Giấy, Hà Nội',      1),
  ( 2, 'KH-002', 'Công ty TNHH Kiểm Toán Minh Bạch (bịa)',    '0319000002',    '0281235002', 'admin@minhbach.vd',    'Q.1, TP.HCM',           1),
  ( 3, 'KH-003', 'Trường THPT Tập Sự (bịa)',                  '0109000003',    '0241235003', 'vanthu@thpttapsu.vd',  'Long Biên, Hà Nội',     1),
  ( 4, 'KH-004', 'Công ty TNHH Logistics Gió Nam (bịa)',      '0319000004',    '0281235004', 'office@gionam.vd',     'Q.7, TP.HCM',           1),
  ( 5, 'KH-005', 'Công ty CP Thực Phẩm Bếp Việt (bịa)',       '0319000005',    '0281235005', 'hcns@bepviet.vd',      'Thủ Đức, TP.HCM',       1),
  ( 6, 'KH-006', 'Văn phòng Luật Ánh Sáng (bịa)',             '0109000006001', '0901235006', 'lienhe@luatanhsang.vd', 'Hoàn Kiếm, Hà Nội',    1),
  ( 7, 'KH-007', 'Công ty TNHH Xây Dựng Nền Móng (bịa)',      '0109000007',    '0241235007', 'vattu@nenmong.vd',     'Hà Đông, Hà Nội',       1),
  ( 8, 'KH-008', 'Phòng khám Đa khoa Tâm An (bịa)',           '0319000008',    '0281235008', 'hanhchinh@taman.vd',   'Q.3, TP.HCM',           1),
  ( 9, 'KH-009', 'Khách lẻ',                                  NULL,            NULL,         NULL,                   NULL,                    1),
  (10, 'KH-010', 'Công ty TNHH Nợ Cũ (bịa)',                  '0109000010',    '0241235010', 'ketoan@nocu.vd',       'Đống Đa, Hà Nội',       0);

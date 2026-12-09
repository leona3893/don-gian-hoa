-- Giai đoạn 3 của "ERP Tập Sự": Kế toán (phiếu thu, phiếu chi, công nợ, khoá sổ, báo cáo).
-- Chạy SAU erp.sql và ban-hang.sql. Phần trên chạy lại được nhiều lần (IF NOT EXISTS / OR IGNORE).
-- Các cột mới của bảng cũ (khach_hang.han_muc_no, hoa_don.da_thu, don_mua.da_tra…) do nangCap trong api.js thêm.

-- Phiếu thu (khách trả tiền) và phiếu chi (trả tiền nhà cung cấp) dùng chung một bảng.
CREATE TABLE IF NOT EXISTS phieu_tien (
  id             INTEGER PRIMARY KEY,
  so_ct          TEXT NOT NULL UNIQUE,                     -- PT-2026-0001 / PC-2026-0001
  loai           TEXT NOT NULL CHECK (loai IN ('THU','CHI')),
  ngay_ct        TEXT NOT NULL,
  khach_hang_id  INTEGER REFERENCES khach_hang(id),        -- phiếu thu
  ncc_id         INTEGER REFERENCES nha_cung_cap(id),      -- phiếu chi
  phuong_thuc    TEXT NOT NULL CHECK (phuong_thuc IN ('TIEN_MAT','CHUYEN_KHOAN')),
  so_tien        INTEGER NOT NULL,
  dien_giai      TEXT,
  trang_thai     TEXT NOT NULL CHECK (trang_thai IN ('HOAN_THANH','DA_HUY')),
  nguoi_tao      INTEGER NOT NULL REFERENCES nguoi_dung(id),
  ngay_tao       TEXT NOT NULL,
  nguoi_huy      INTEGER REFERENCES nguoi_dung(id),
  ngay_huy       TEXT,
  ly_do_huy      TEXT
);

-- Một phiếu trả cho một hoặc nhiều chứng từ: hoá đơn (phiếu thu) hoặc đơn mua (phiếu chi).
CREATE TABLE IF NOT EXISTS phieu_tien_dong (
  id          INTEGER PRIMARY KEY,
  phieu_id    INTEGER NOT NULL REFERENCES phieu_tien(id),
  hoa_don_id  INTEGER REFERENCES hoa_don(id),
  don_mua_id  INTEGER REFERENCES don_mua(id),
  so_tien     INTEGER NOT NULL
);

INSERT OR IGNORE INTO cau_hinh (khoa, gia_tri) VALUES
  ('han_muc_chi', '20000000'),              -- phiếu chi trên mức này chỉ Quản trị lập được
  ('ngay_khoa_so', '2026-10-31');           -- chứng từ có ngày <= ngày này không lập/huỷ được ('' = chưa khoá)

-- ==== CHỈ CHẠY MỘT LẦN, ngay sau khi thêm các cột mới ====
-- han_muc_no: tổng nợ tối đa (hoá đơn chưa thu + đơn đã xác nhận chưa lập hoá đơn); NULL = không giới hạn.
-- han_tt_ngay: số ngày được nợ kể từ ngày hoá đơn.
UPDATE khach_hang SET han_muc_no = 10000000,  han_tt_ngay = 30 WHERE ma = 'KH-001';
UPDATE khach_hang SET han_muc_no = 10000000,  han_tt_ngay = 15 WHERE ma = 'KH-002';
UPDATE khach_hang SET han_muc_no = NULL,      han_tt_ngay = 45 WHERE ma = 'KH-003';
UPDATE khach_hang SET han_muc_no = 5000000,   han_tt_ngay = 30 WHERE ma = 'KH-004';
UPDATE khach_hang SET han_muc_no = 1000000,   han_tt_ngay = 7  WHERE ma = 'KH-005';
UPDATE khach_hang SET han_muc_no = 15000000,  han_tt_ngay = 30 WHERE ma = 'KH-006';
UPDATE khach_hang SET han_muc_no = 30000000,  han_tt_ngay = 30 WHERE ma = 'KH-007';
UPDATE khach_hang SET han_muc_no = 20000000,  han_tt_ngay = 15 WHERE ma = 'KH-008';
UPDATE khach_hang SET han_muc_no = NULL,      han_tt_ngay = 0  WHERE ma = 'KH-009';
UPDATE khach_hang SET han_muc_no = 5000000,   han_tt_ngay = 30 WHERE ma = 'KH-010';
-- Hoá đơn và dòng hoá đơn có từ giai đoạn 2: tính hạn thanh toán, chụp giá vốn theo giá mua hiện tại.
UPDATE hoa_don SET han_tt = date(ngay_hd, '+' || (SELECT han_tt_ngay FROM khach_hang k WHERE k.id = hoa_don.khach_hang_id) || ' days') WHERE han_tt IS NULL;
UPDATE hoa_don_dong SET gia_von = (SELECT gia_mua FROM san_pham s WHERE s.id = hoa_don_dong.san_pham_id) WHERE gia_von = 0;

-- Dữ liệu luyện tập: GIAO VẬN (dùng cho Bài 6)
-- Dữ liệu giả, có cài sẵn lỗi để bạn tự tìm. Chạy lại bao nhiêu lần cũng được.
-- Cách dùng: dán TOÀN BỘ file này vào sqliteonline.com (chọn SQLite) hoặc DB Browser for SQLite, bấm Run một lần.

DROP TABLE IF EXISTS su_kien_van_don;
DROP TABLE IF EXISTS van_don;
DROP TABLE IF EXISTS chi_tiet_don;
DROP TABLE IF EXISTS don_hang;

CREATE TABLE don_hang (
  id          INTEGER PRIMARY KEY,
  ma_don      TEXT,
  khach_hang  TEXT,
  trang_thai  TEXT,     -- CHO_THANH_TOAN, DA_THANH_TOAN, DA_HUY
  tong_tien   INTEGER,  -- quy tắc: = tổng (so_luong × don_gia) của các dòng chi tiết
  ngay_tao    TEXT
);

CREATE TABLE chi_tiet_don (
  id         INTEGER PRIMARY KEY,
  don_id     INTEGER,
  san_pham   TEXT,
  so_luong   INTEGER,
  don_gia    INTEGER
);

-- Quy tắc: đơn DA_THANH_TOAN phải có vận đơn; đơn DA_HUY không được có vận đơn.
CREATE TABLE van_don (
  id           INTEGER PRIMARY KEY,
  ma_van_don   TEXT,
  don_id       INTEGER,
  ngay_tao     TEXT
);

-- Quy tắc: thứ tự luôn là DA_LAY_HANG → DANG_VAN_CHUYEN → DA_GIAO.
CREATE TABLE su_kien_van_don (
  id           INTEGER PRIMARY KEY,
  van_don_id   INTEGER,
  trang_thai   TEXT,
  thoi_gian    TEXT
);

INSERT INTO don_hang VALUES
 ( 1, 'DH-1001', 'Lan',   'DA_THANH_TOAN',  350000, '2026-11-01'),
 ( 2, 'DH-1002', 'Tuấn',  'DA_THANH_TOAN',  520000, '2026-11-02'),
 ( 3, 'DH-1003', 'Hằng',  'DA_THANH_TOAN',  900000, '2026-11-02'),
 ( 4, 'DH-1004', 'Phúc',  'DA_THANH_TOAN',  150000, '2026-11-03'),
 ( 5, 'DH-1005', 'Yến',   'CHO_THANH_TOAN', 240000, '2026-11-04'),
 ( 6, 'DH-1006', 'Khoa',  'DA_THANH_TOAN',  610000, '2026-11-05'),
 ( 7, 'DH-1007', 'Như',   'DA_THANH_TOAN',  275000, '2026-11-05'),
 ( 8, 'DH-1008', 'Đạt',   'DA_THANH_TOAN',  130000, '2026-11-06'),
 ( 9, 'DH-1009', 'Thảo',  'DA_HUY',         410000, '2026-11-07'),
 (10, 'DH-1010', 'Sơn',   'DA_THANH_TOAN',  980000, '2026-11-08');

INSERT INTO chi_tiet_don VALUES
 ( 1,  1, 'Áo thun',      2, 175000),
 ( 2,  2, 'Quần jean',    1, 520000),
 ( 3,  3, 'Giày chạy',    1, 750000),
 ( 4,  3, 'Tất',          3,  40000),
 ( 5,  4, 'Mũ lưỡi trai', 1, 150000),
 ( 6,  5, 'Khăn',         2, 120000),
 ( 7,  6, 'Áo khoác',     1, 610000),
 ( 8,  7, 'Ví da',        1, 275000),
 ( 9,  8, 'Dây lưng',     1, 130000),
 (10,  9, 'Balo',         1, 410000),
 (11, 10, 'Đồng hồ',      1, 880000),
 (12, 10, 'Dây đồng hồ',  1, 100000);

INSERT INTO van_don VALUES
 (1, 'VD-5001',  1, '2026-11-01'),
 (2, 'VD-5002',  2, '2026-11-02'),
 (3, 'VD-5003',  3, '2026-11-03'),
 (4, 'VD-5006',  6, '2026-11-05'),
 (5, 'VD-5008',  8, '2026-11-06'),
 (6, 'VD-5009',  9, '2026-11-07'),
 (7, 'VD-5010', 10, '2026-11-08'),
 (8, 'VD-5099', 99, '2026-11-08');

INSERT INTO su_kien_van_don VALUES
 ( 1, 1, 'DA_LAY_HANG',     '2026-11-01 15:00'),
 ( 2, 1, 'DANG_VAN_CHUYEN', '2026-11-02 08:00'),
 ( 3, 1, 'DA_GIAO',         '2026-11-03 10:30'),
 ( 4, 2, 'DA_LAY_HANG',     '2026-11-02 16:00'),
 ( 5, 2, 'DANG_VAN_CHUYEN', '2026-11-03 09:00'),
 ( 6, 3, 'DA_LAY_HANG',     '2026-11-03 14:00'),
 ( 7, 3, 'DA_GIAO',         '2026-11-04 09:00'),
 ( 8, 3, 'DANG_VAN_CHUYEN', '2026-11-04 18:00'),
 ( 9, 4, 'DA_LAY_HANG',     '2026-11-05 13:00'),
 (10, 4, 'DANG_VAN_CHUYEN', '2026-11-06 07:30'),
 (11, 4, 'DA_GIAO',         '2026-11-07 11:00'),
 (12, 5, 'DA_LAY_HANG',     '2026-11-06 17:00'),
 (13, 7, 'DA_LAY_HANG',     '2026-11-08 12:00');

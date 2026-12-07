-- Dữ liệu luyện tập: NGÂN HÀNG (dùng cho Bài 4)
-- Dữ liệu giả, có cài sẵn lỗi để bạn tự tìm. Chạy lại bao nhiêu lần cũng được.
-- Cách dùng: dán TOÀN BỘ file này vào sqliteonline.com (chọn SQLite) hoặc DB Browser for SQLite, bấm Run một lần.

DROP TABLE IF EXISTS giao_dich;
DROP TABLE IF EXISTS tai_khoan;
DROP TABLE IF EXISTS khach_hang;

CREATE TABLE khach_hang (
  id        INTEGER PRIMARY KEY,
  ho_ten    TEXT NOT NULL,
  cccd      TEXT,              -- số căn cước, quy tắc: bắt buộc có
  email     TEXT,
  ngay_tao  TEXT
);

CREATE TABLE tai_khoan (
  id          INTEGER PRIMARY KEY,
  so_tk       TEXT NOT NULL,
  khach_id    INTEGER,
  so_du       INTEGER,         -- đơn vị: đồng. Quy tắc: không được âm
  trang_thai  TEXT,            -- MO = đang mở, DONG = đã đóng
  ngay_mo     TEXT,
  ngay_dong   TEXT             -- chỉ có khi trang_thai = DONG
);

CREATE TABLE giao_dich (
  id         INTEGER PRIMARY KEY,
  tk_id      INTEGER,
  loai       TEXT,             -- NAP, RUT, CHUYEN
  so_tien    INTEGER,          -- quy tắc: luôn lớn hơn 0
  thoi_gian  TEXT,
  ghi_chu    TEXT
);

INSERT INTO khach_hang VALUES
 (1, 'Nguyễn Văn An',    '001090000001', 'an.nguyen@vd.com',   '2025-01-10'),
 (2, 'Trần Thị Bình',    '001090000002', 'binh.tran@vd.com',   '2025-02-14'),
 (3, 'Lê Hoàng Cường',   NULL,           'cuong.le@vd.com',    '2025-03-02'),
 (4, 'Phạm Thu Dung',    '',             'dung.pham@vd.com',   '2025-03-20'),
 (5, 'Hoàng Minh Đức',   '001090000005', 'duc.hoang.vd.com',   '2025-04-08'),
 (6, 'Vũ Ngọc Hà',       '001090000006', 'ha.vu@vd.com',       '2025-05-19'),
 (7, 'Đặng Quốc Huy',    '001090000007', 'huy.dang@vd.com',    '2025-06-01'),
 (8, 'Nguyễn Lan Hương', '001090000008', 'huong.nguyen@vd.com','2025-07-23');

INSERT INTO tai_khoan VALUES
 (1, '1000001', 1,  5200000, 'MO',   '2025-01-10', NULL),
 (2, '1000002', 2,   150000, 'MO',   '2025-02-14', NULL),
 (3, '1000003', 3,  -350000, 'MO',   '2025-03-02', NULL),
 (4, '1000004', 4,        0, 'DONG', '2025-03-20', '2026-10-31'),
 (5, '1000005', 5, 12000000, 'MO',   '2025-04-08', NULL),
 (6, '1000006', 6,   800000, 'MO',   '2025-05-19', NULL),
 (7, '1000007', 7,        0, 'DONG', '2025-06-01', '2026-09-30'),
 (8, '1000008', 8,   450000, 'MO',   '2025-07-23', NULL);

INSERT INTO giao_dich VALUES
 ( 1, 1, 'NAP',     2000000, '2026-11-01 08:15', 'Nạp tiền mặt'),
 ( 2, 1, 'RUT',      500000, '2026-11-03 17:40', 'Rút ATM'),
 ( 3, 2, 'NAP',      150000, '2026-11-04 09:02', 'Nạp tiền'),
 ( 4, 3, 'RUT',      850000, '2026-11-05 11:30', 'Rút tại quầy'),
 ( 5, 5, 'NAP',    25000000, '2026-11-06 14:00', 'Lương tháng 10'),
 ( 6, 5, 'CHUYEN', 13000000, '2026-11-07 10:20', 'Chuyển mua xe'),
 ( 7, 6, 'NAP',     1000000, '2026-11-08 08:00', 'Nạp tiền'),
 ( 8, 6, 'RUT',           0, '2026-11-08 08:05', 'Rút 0 đồng'),
 ( 9, 4, 'NAP',      300000, '2026-11-09 15:45', 'Nạp vào tài khoản'),
 (10, 8, 'NAP',      450000, '2026-11-10 19:10', 'Nạp tiền'),
 (11, 1, 'CHUYEN',  -200000, '2026-11-11 21:00', 'Chuyển cho Bình'),
 (12, 6, 'RUT',      200000, '2026-11-12 07:30', 'Rút ATM'),
 (13, 7, 'RUT',     3000000, '2026-09-29 16:00', 'Rút hết trước khi đóng'),
 (14, 1, 'NAP',     3500000, '2030-01-15 09:00', 'Nạp tiền'),
 (15, 5, 'RUT',      800000, '2026-11-14 12:00', 'Rút ATM'),
 (16, 2, 'CHUYEN',    100000, '2026-11-15 13:25', 'Chuyển khoản');

-- Dữ liệu gốc của "Tiệm Tập Sự" — cửa hàng giả để thực hành test.
-- Toàn bộ là dữ liệu bịa. Có CÀI SẴN lỗi dữ liệu để bạn tự tìm.
-- Chạy lại bao nhiêu lần cũng được: mỗi lần đều xoá bảng cũ và tạo lại từ đầu.

DROP TABLE IF EXISTS chi_tiet_don;
DROP TABLE IF EXISTS don_hang;
DROP TABLE IF EXISTS gio_hang;
DROP TABLE IF EXISTS phien;
DROP TABLE IF EXISTS ma_giam_gia;
DROP TABLE IF EXISTS san_pham;
DROP TABLE IF EXISTS khach_hang;

CREATE TABLE khach_hang (
  id        INTEGER PRIMARY KEY,
  ho_ten    TEXT NOT NULL,
  email     TEXT NOT NULL,
  mat_khau  TEXT NOT NULL,
  sdt       TEXT,
  ngay_tao  TEXT NOT NULL
);

-- Mỗi lần đăng nhập thành công sinh ra một dòng ở đây.
CREATE TABLE phien (
  token     TEXT PRIMARY KEY,
  khach_id  INTEGER NOT NULL,
  tao_luc   TEXT NOT NULL
);

CREATE TABLE san_pham (
  id        INTEGER PRIMARY KEY,
  ten       TEXT NOT NULL,
  danh_muc  TEXT NOT NULL,
  gia       INTEGER NOT NULL,
  ton_kho   INTEGER NOT NULL,
  dang_ban  INTEGER NOT NULL DEFAULT 1   -- 1 = đang bán, 0 = ngừng bán
);

CREATE TABLE gio_hang (
  id           INTEGER PRIMARY KEY,
  khach_id     INTEGER NOT NULL,
  san_pham_id  INTEGER NOT NULL,
  so_luong     INTEGER NOT NULL
);

CREATE TABLE ma_giam_gia (
  ma         TEXT PRIMARY KEY,
  phan_tram  INTEGER NOT NULL,
  het_han    TEXT NOT NULL,     -- dùng được tới hết ngày này
  con_lai    INTEGER NOT NULL   -- còn bao nhiêu lượt dùng
);

CREATE TABLE don_hang (
  id           INTEGER PRIMARY KEY,
  ma_don       TEXT NOT NULL,
  khach_id     INTEGER NOT NULL,
  trang_thai   TEXT NOT NULL,   -- CHO_XAC_NHAN, DANG_GIAO, DA_GIAO, DA_HUY
  tam_tinh     INTEGER NOT NULL,
  giam_gia     INTEGER NOT NULL DEFAULT 0,
  tong_tien    INTEGER NOT NULL,
  ma_giam_gia  TEXT,
  ngay_tao     TEXT NOT NULL
);

CREATE TABLE chi_tiet_don (
  id           INTEGER PRIMARY KEY,
  don_id       INTEGER NOT NULL,
  san_pham_id  INTEGER NOT NULL,
  so_luong     INTEGER NOT NULL,
  don_gia      INTEGER NOT NULL
);

INSERT INTO khach_hang VALUES
  (1, 'Nguyễn Văn An',   'an@vd.com',   '123456',   '0912345678', '2026-08-02 09:12:00'),
  (2, 'Trần Thị Bình',   'binh@vd.com', '123456',   '0987654321', '2026-08-15 14:03:00'),
  (3, 'Lê Minh Chi',     'chi@vd.com',  '123456',   '0356789012', '2026-09-10 20:41:00'),
  (4, 'Phạm Quốc Dũng',  'dung@vd.com', 'matkhau1', NULL,         '2026-10-01 07:55:00'),
  (5, 'Trần Văn Bình',   'binh@vd.com', 'abc123',   '0901112233', '2026-11-20 18:20:00');

INSERT INTO san_pham VALUES
  ( 1, 'Cà phê sữa đá lon 330ml',     'Đồ uống',  15000, 120, 1),
  ( 2, 'Trà xanh chai 500ml',         'Đồ uống',  10000, 200, 1),
  ( 3, 'Nước suối 1,5L',              'Đồ uống',   8000, 300, 1),
  ( 4, 'Sữa tươi không đường 1L',     'Đồ uống',  38000,  60, 1),
  ( 5, 'Nước cam ép 1L',              'Đồ uống',  45000,  25, 1),
  ( 6, 'Bánh quy bơ hộp 400g',        'Bánh kẹo', 89000,  40, 1),
  ( 7, 'Kẹo dừa 250g',                'Bánh kẹo', 35000,  80, 1),
  ( 8, 'Bánh tráng trộn',             'Bánh kẹo', 20000,  -3, 1),
  ( 9, 'Sô-cô-la đen 100g',           'Bánh kẹo', 55000,  30, 1),
  (10, 'Hạt điều rang muối 500g',     'Bánh kẹo', 165000, 15, 1),
  (11, 'Nước mắm 500ml',              'Gia vị',   42000,  90, 1),
  (12, 'Hạt nêm 400g',                'Gia vị',   32000,  70, 1),
  (13, 'Tiêu đen xay 100g',           'Gia vị',   28000,  50, 1),
  (14, 'Dầu ăn 1L',                   'Gia vị',   52000,  65, 1),
  (15, 'Đường cát trắng 1kg',         'Gia vị',   26000, 100, 1),
  (16, 'Nồi cơm điện 1,8L',           'Gia dụng', 890000,  8, 1),
  (17, 'Ấm siêu tốc 1,7L',            'Gia dụng', 320000, 12, 1),
  (18, 'Chảo chống dính 26cm',        'Gia dụng', 245000,  2, 1),
  (19, 'Hộp đựng thực phẩm (bộ 5)',   'Gia dụng', 129000, 35, 1),
  (20, 'Khăn lau bếp (gói 3)',        'Gia dụng',  39000,  0, 1),
  (21, 'Bánh trung thu thập cẩm',     'Bánh kẹo', 75000,  10, 0),
  (22, 'Quạt mini cầm tay',           'Gia dụng', 99000,   5, 0);

INSERT INTO ma_giam_gia VALUES
  ('GIAM10',  10, '2027-12-31', 100),
  ('TET2026', 20, '2026-02-28',  37),
  ('HETLUOT', 15, '2027-06-30',   0);

INSERT INTO gio_hang VALUES
  (1, 1, 13, 2);

INSERT INTO don_hang VALUES
  ( 1, 'DH-1001',  1, 'DA_GIAO',      118000,     0, 118000, NULL,      '2026-11-02 10:15:00'),
  ( 2, 'DH-1002',  2, 'DA_GIAO',      890000,     0, 890000, NULL,      '2026-11-05 14:30:00'),
  ( 3, 'DH-1003',  1, 'DA_GIAO',      169000,     0, 169000, NULL,      '2026-11-08 09:00:00'),
  ( 4, 'DH-1004',  3, 'DANG_GIAO',    320000, 32000, 288000, 'GIAM10',  '2026-11-12 20:45:00'),
  ( 5, 'DH-1005',  1, 'DA_HUY',       165000,     0, 165000, NULL,      '2026-11-15 11:20:00'),
  ( 6, 'DH-1006', 99, 'DA_GIAO',       60000,     0,  60000, NULL,      '2026-11-18 16:00:00'),
  ( 7, 'DH-1007',  1, 'DA_GIAO',      130000, 26000, 104000, 'TET2026', '2026-11-22 08:30:00'),
  ( 8, 'DH-1008',  2, 'CHO_XAC_NHAN', 160000,     0, 160000, NULL,      '2026-11-28 19:10:00'),
  ( 9, 'DH-1009',  1, 'DANG_GIAO',    245000,     0, 245000, NULL,      '2026-12-01 13:05:00'),
  (10, 'DH-1010',  1, 'CHO_XAC_NHAN',  76000,     0,  76000, NULL,      '2026-12-05 21:40:00');

INSERT INTO chi_tiet_don VALUES
  ( 1,  1,  4, 2,  38000),
  ( 2,  1, 11, 1,  42000),
  ( 3,  2, 16, 1, 890000),
  ( 4,  3,  6, 1,  89000),
  ( 5,  3,  7, 2,  35000),
  ( 6,  4, 17, 1, 320000),
  ( 7,  5, 10, 1, 165000),
  ( 8,  6,  1, 4,  15000),
  ( 9,  7, 14, 2,  52000),
  (10,  7, 15, 1,  26000),
  (11,  8,  9, 2,  55000),
  (12,  8, 50, 1,  50000),
  (13,  9, 18, 1, 245000),
  (14, 10,  2, 6,  10000),
  (15, 10,  3, 2,   8000);

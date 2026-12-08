-- Dữ liệu gốc của "ERP Tập Sự" — Công ty TNHH Tập Sự, nhà phân phối văn phòng phẩm và thiết bị.
-- Toàn bộ tên người, công ty, mã số thuế đều là BỊA.
-- File này chỉ chứa cấu trúc bảng + danh mục. Tồn đầu kỳ và các chứng từ mẫu (đơn mua, phiếu kho)
-- được tạo bằng chính các nghiệp vụ trong api.js (hàm napMau) để số liệu luôn khớp nhau.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS nhat_ky;
DROP TABLE IF EXISTS the_kho;
DROP TABLE IF EXISTS phieu_kho_dong;
DROP TABLE IF EXISTS phieu_kho;
DROP TABLE IF EXISTS don_mua_dong;
DROP TABLE IF EXISTS don_mua;
DROP TABLE IF EXISTS ton_kho;
DROP TABLE IF EXISTS san_pham;
DROP TABLE IF EXISTS nha_cung_cap;
DROP TABLE IF EXISTS kho;
DROP TABLE IF EXISTS so_chung_tu;
DROP TABLE IF EXISTS cau_hinh;
DROP TABLE IF EXISTS phien;
DROP TABLE IF EXISTS nguoi_dung;

-- ---------- Hệ thống ----------
CREATE TABLE nguoi_dung (
  id             INTEGER PRIMARY KEY,
  ten_dang_nhap  TEXT NOT NULL UNIQUE,
  ho_ten         TEXT NOT NULL,
  mat_khau       TEXT NOT NULL,            -- môi trường tập sự nên lưu thẳng, ERP thật phải băm
  vai_tro        TEXT NOT NULL CHECK (vai_tro IN ('ADMIN','MUA_HANG','KHO','BAN_HANG','KE_TOAN')),
  hoat_dong      INTEGER NOT NULL DEFAULT 1,
  ngay_tao       TEXT NOT NULL
);

CREATE TABLE phien (
  token          TEXT PRIMARY KEY,
  nguoi_dung_id  INTEGER NOT NULL REFERENCES nguoi_dung(id),
  tao_luc        TEXT NOT NULL
);

CREATE TABLE cau_hinh (
  khoa     TEXT PRIMARY KEY,
  gia_tri  TEXT NOT NULL
);

-- Bộ đếm số chứng từ: khoa = 'PO-2026' → so_cuoi = 12 → chứng từ kế tiếp là PO-2026-0013.
CREATE TABLE so_chung_tu (
  khoa     TEXT PRIMARY KEY,
  so_cuoi  INTEGER NOT NULL
);

-- Mọi thao tác ghi đều để lại một dòng ở đây: ai, lúc nào, trước/sau ra sao.
CREATE TABLE nhat_ky (
  id             INTEGER PRIMARY KEY,
  thoi_gian      TEXT NOT NULL,
  nguoi_dung_id  INTEGER REFERENCES nguoi_dung(id),
  hanh_dong      TEXT NOT NULL,
  doi_tuong      TEXT NOT NULL,
  doi_tuong_id   INTEGER,
  ma             TEXT,
  truoc          TEXT,                     -- JSON
  sau            TEXT,                     -- JSON
  ghi_chu        TEXT
);

-- ---------- Danh mục ----------
CREATE TABLE kho (
  id         INTEGER PRIMARY KEY,
  ma         TEXT NOT NULL UNIQUE,
  ten        TEXT NOT NULL,
  dia_chi    TEXT,
  hoat_dong  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE nha_cung_cap (
  id          INTEGER PRIMARY KEY,
  ma          TEXT NOT NULL UNIQUE,
  ten         TEXT NOT NULL,
  ma_so_thue  TEXT,
  sdt         TEXT,
  email       TEXT,
  dia_chi     TEXT,
  hoat_dong   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE san_pham (
  id             INTEGER PRIMARY KEY,
  ma             TEXT NOT NULL UNIQUE,     -- SKU
  ten            TEXT NOT NULL,
  don_vi         TEXT NOT NULL,
  nhom           TEXT NOT NULL,
  gia_mua        INTEGER NOT NULL CHECK (gia_mua >= 0),
  gia_ban        INTEGER NOT NULL CHECK (gia_ban >= 0),
  thue_vat       INTEGER NOT NULL CHECK (thue_vat IN (0,5,8,10)),
  ton_toi_thieu  INTEGER NOT NULL DEFAULT 0,
  hoat_dong      INTEGER NOT NULL DEFAULT 1
);

-- ---------- Kho ----------
CREATE TABLE ton_kho (
  san_pham_id  INTEGER NOT NULL REFERENCES san_pham(id),
  kho_id       INTEGER NOT NULL REFERENCES kho(id),
  so_luong     INTEGER NOT NULL,
  PRIMARY KEY (san_pham_id, kho_id)
);

-- loai: NHAP_MUA (nhận hàng từ đơn mua), CHUYEN_KHO, DIEU_CHINH (kiểm kê, tồn đầu kỳ)
CREATE TABLE phieu_kho (
  id          INTEGER PRIMARY KEY,
  so_ct       TEXT NOT NULL UNIQUE,
  loai        TEXT NOT NULL CHECK (loai IN ('NHAP_MUA','CHUYEN_KHO','DIEU_CHINH')),
  ngay_ct     TEXT NOT NULL,
  kho_id      INTEGER NOT NULL REFERENCES kho(id),     -- kho nhập / kho đi / kho điều chỉnh
  kho_den_id  INTEGER REFERENCES kho(id),              -- chỉ phiếu chuyển kho
  don_mua_id  INTEGER REFERENCES don_mua(id),          -- chỉ phiếu nhập mua
  trang_thai  TEXT NOT NULL CHECK (trang_thai IN ('HOAN_THANH','DA_HUY')),
  ghi_chu     TEXT,
  nguoi_tao   INTEGER NOT NULL REFERENCES nguoi_dung(id),
  ngay_tao    TEXT NOT NULL,
  nguoi_huy   INTEGER REFERENCES nguoi_dung(id),
  ngay_huy    TEXT,
  ly_do_huy   TEXT
);

CREATE TABLE phieu_kho_dong (
  id           INTEGER PRIMARY KEY,
  phieu_id     INTEGER NOT NULL REFERENCES phieu_kho(id),
  san_pham_id  INTEGER NOT NULL REFERENCES san_pham(id),
  don_mua_dong_id INTEGER REFERENCES don_mua_dong(id),
  so_luong     INTEGER NOT NULL            -- điều chỉnh được phép âm
);

-- Thẻ kho: mỗi lần tồn thay đổi ghi một dòng. Tổng thay_doi theo (sản phẩm, kho) phải bằng ton_kho.
CREATE TABLE the_kho (
  id           INTEGER PRIMARY KEY,
  thoi_gian    TEXT NOT NULL,
  san_pham_id  INTEGER NOT NULL REFERENCES san_pham(id),
  kho_id       INTEGER NOT NULL REFERENCES kho(id),
  thay_doi     INTEGER NOT NULL,
  ton_sau      INTEGER NOT NULL,
  phieu_id     INTEGER REFERENCES phieu_kho(id),
  so_ct        TEXT,
  dien_giai    TEXT
);

-- ---------- Mua hàng ----------
CREATE TABLE don_mua (
  id            INTEGER PRIMARY KEY,
  so_ct         TEXT NOT NULL UNIQUE,
  ncc_id        INTEGER NOT NULL REFERENCES nha_cung_cap(id),
  kho_id        INTEGER NOT NULL REFERENCES kho(id),
  ngay_dat      TEXT NOT NULL,
  ngay_du_kien  TEXT,
  trang_thai    TEXT NOT NULL CHECK (trang_thai IN ('NHAP','CHO_DUYET','DA_DUYET','NHAN_MOT_PHAN','HOAN_THANH','TU_CHOI','DA_HUY')),
  tien_hang     INTEGER NOT NULL,
  tien_thue     INTEGER NOT NULL,
  tong_tien     INTEGER NOT NULL,
  ghi_chu       TEXT,
  ly_do         TEXT,                      -- lý do từ chối / huỷ
  phien_ban     INTEGER NOT NULL DEFAULT 1, -- tăng mỗi lần đổi, để chặn hai người sửa đè nhau
  nguoi_tao     INTEGER NOT NULL REFERENCES nguoi_dung(id),
  ngay_tao      TEXT NOT NULL,
  nguoi_duyet   INTEGER REFERENCES nguoi_dung(id),
  ngay_duyet    TEXT,
  ngay_sua      TEXT
);

CREATE TABLE don_mua_dong (
  id           INTEGER PRIMARY KEY,
  don_mua_id   INTEGER NOT NULL REFERENCES don_mua(id),
  san_pham_id  INTEGER NOT NULL REFERENCES san_pham(id),
  so_luong     INTEGER NOT NULL,
  don_gia      INTEGER NOT NULL,
  thue_vat     INTEGER NOT NULL,
  da_nhan      INTEGER NOT NULL DEFAULT 0
);

-- ---------- Cấu hình ----------
INSERT INTO cau_hinh (khoa, gia_tri) VALUES
  ('han_muc_duyet_po', '50000000'),        -- đơn mua có tổng tiền (gồm thuế) vượt mức này chỉ Quản trị được duyệt
  ('che_do_bug', '0');                     -- 1 = bật các BUG CÀI SẴN (xem HUONG-DAN.md)

-- ---------- Người dùng (mật khẩu đều là 123456) ----------
INSERT INTO nguoi_dung (id, ten_dang_nhap, ho_ten, mat_khau, vai_tro, hoat_dong, ngay_tao) VALUES
  (1, 'admin',    'Trần Quản Trị',  '123456', 'ADMIN',    1, '2026-10-01 08:00:00'),
  (2, 'mua1',     'Nguyễn Thị Lan', '123456', 'MUA_HANG', 1, '2026-10-01 08:00:00'),
  (3, 'mua2',     'Lê Văn Minh',    '123456', 'MUA_HANG', 1, '2026-10-01 08:00:00'),
  (4, 'kho1',     'Phạm Văn Hùng',  '123456', 'KHO',      1, '2026-10-01 08:00:00'),
  (5, 'kho2',     'Võ Thị Mai',     '123456', 'KHO',      1, '2026-10-01 08:00:00'),
  (6, 'ban1',     'Đỗ Quốc Bảo',    '123456', 'BAN_HANG', 1, '2026-10-01 08:00:00'),
  (7, 'ketoan1',  'Bùi Thu Hà',     '123456', 'KE_TOAN',  1, '2026-10-01 08:00:00'),
  (8, 'nghiviec', 'Hoàng Văn Cũ',   '123456', 'MUA_HANG', 0, '2026-10-01 08:00:00');

-- ---------- Kho ----------
INSERT INTO kho (id, ma, ten, dia_chi, hoat_dong) VALUES
  (1, 'KHO-HN',  'Kho Hà Nội',     'Lô B2, KCN Tập Sự, Long Biên, Hà Nội', 1),
  (2, 'KHO-HCM', 'Kho TP.HCM',     '15 Đường số 9, Thủ Đức, TP.HCM',        1),
  (3, 'KHO-DN',  'Kho Đà Nẵng',    '8 Lê Văn Hiến, Ngũ Hành Sơn, Đà Nẵng',  0);

-- ---------- Nhà cung cấp ----------
INSERT INTO nha_cung_cap (id, ma, ten, ma_so_thue, sdt, email, dia_chi, hoat_dong) VALUES
  (1, 'NCC-001', 'Công ty TNHH Giấy Sao Khuê (bịa)',         '0310000001', '0281234001', 'ban-hang@saokhue.vd',  'Q.Tân Bình, TP.HCM', 1),
  (2, 'NCC-002', 'Công ty CP Bút Viết Ánh Dương (bịa)',      '0310000002', '0281234002', 'sales@anhduong.vd',    'Q.12, TP.HCM',       1),
  (3, 'NCC-003', 'Công ty TNHH Thiết Bị Số Hải Đăng (bịa)',  '0100000003', '0241234003', 'kd@haidang.vd',        'Cầu Giấy, Hà Nội',   1),
  (4, 'NCC-004', 'Công ty CP Điện Máy Bình Minh (bịa)',      '0100000004', '0241234004', 'order@binhminh.vd',    'Hoàng Mai, Hà Nội',  1),
  (5, 'NCC-005', 'Công ty TNHH Pantry Xanh (bịa)',           '0310000005', '0281234005', 'hello@pantryxanh.vd',  'Q.7, TP.HCM',        1),
  (6, 'NCC-006', 'Hộ kinh doanh Văn Phòng Phẩm Cô Ba (bịa)', '0310000006001', '0901234006', 'coba@vpp.vd',      'Q.5, TP.HCM',        1),
  (7, 'NCC-007', 'Công ty TNHH Nội Thất Gỗ Việt (bịa)',      '0400000007', '0236123007', 'lienhe@goviet.vd',     'Hải Châu, Đà Nẵng',  1),
  (8, 'NCC-008', 'Công ty TNHH Mực In Cũ (bịa)',             '0100000008', '0241234008', 'cu@mucin.vd',          'Đống Đa, Hà Nội',    0);

-- ---------- Sản phẩm ----------
INSERT INTO san_pham (id, ma, ten, don_vi, nhom, gia_mua, gia_ban, thue_vat, ton_toi_thieu, hoat_dong) VALUES
  ( 1, 'VPP-GIAY-A4-70',  'Giấy A4 70gsm (ram 500 tờ)',     'Ram',   'Văn phòng phẩm', 62000,   78000,   10, 200, 1),
  ( 2, 'VPP-GIAY-A4-80',  'Giấy A4 80gsm (ram 500 tờ)',     'Ram',   'Văn phòng phẩm', 75000,   95000,   10, 100, 1),
  ( 3, 'VPP-GIAY-A3-80',  'Giấy A3 80gsm (ram 500 tờ)',     'Ram',   'Văn phòng phẩm', 155000,  189000,  10, 20,  1),
  ( 4, 'VPP-BUT-BI-XANH', 'Bút bi xanh (hộp 20 cây)',       'Hộp',   'Văn phòng phẩm', 48000,   65000,   10, 50,  1),
  ( 5, 'VPP-BUT-BI-DO',   'Bút bi đỏ (hộp 20 cây)',         'Hộp',   'Văn phòng phẩm', 48000,   65000,   10, 20,  1),
  ( 6, 'VPP-BUT-DA-QUANG','Bút dạ quang (vỉ 5 màu)',        'Vỉ',    'Văn phòng phẩm', 32000,   45000,   10, 30,  1),
  ( 7, 'VPP-BIA-CONG',    'Bìa còng 7cm',                    'Cái',   'Văn phòng phẩm', 28000,   39000,   10, 50,  1),
  ( 8, 'VPP-KEP-GIAY',    'Kẹp giấy 32mm (hộp 12 cái)',     'Hộp',   'Văn phòng phẩm', 15000,   22000,   10, 40,  1),
  ( 9, 'VPP-SO-A5',       'Sổ bìa da A5',                    'Cuốn',  'Văn phòng phẩm', 42000,   69000,   10, 30,  1),
  (10, 'VPP-GIAY-NOTE',   'Giấy note 3x3 (lốc 12 xấp)',      'Lốc',   'Văn phòng phẩm', 36000,   52000,   10, 30,  1),
  (11, 'VPP-BANG-KEO',    'Băng keo trong 5cm',              'Cuộn',  'Văn phòng phẩm', 9000,    14000,   10, 100, 1),
  (12, 'VPP-MAY-BAM',     'Máy bấm kim số 10',               'Cái',   'Văn phòng phẩm', 38000,   55000,   10, 10,  1),
  (13, 'TB-CHUOT-KD',     'Chuột không dây',                 'Cái',   'Thiết bị',       145000,  219000,  10, 20,  1),
  (14, 'TB-BAN-PHIM',     'Bàn phím có dây',                 'Cái',   'Thiết bị',       160000,  249000,  10, 15,  1),
  (15, 'TB-TAI-NGHE',     'Tai nghe họp trực tuyến',         'Cái',   'Thiết bị',       420000,  590000,  10, 10,  1),
  (16, 'TB-WEBCAM',       'Webcam Full HD',                  'Cái',   'Thiết bị',       610000,  850000,  10, 5,   1),
  (17, 'TB-USB-64',       'USB 64GB',                        'Cái',   'Thiết bị',       95000,   149000,  10, 20,  1),
  (18, 'TB-O-CAM',        'Ổ cắm điện 6 lỗ',                 'Cái',   'Thiết bị',       135000,  199000,  10, 10,  1),
  (19, 'TB-MAN-HINH-24',  'Màn hình 24 inch',                'Cái',   'Thiết bị',       2650000, 3290000, 10, 3,   1),
  (20, 'TB-MAY-IN',       'Máy in laser đen trắng',          'Cái',   'Thiết bị',       3150000, 3990000, 10, 2,   1),
  (21, 'TB-MUC-IN',       'Hộp mực máy in laser',            'Hộp',   'Thiết bị',       560000,  790000,  10, 10,  1),
  (22, 'TB-MAY-HUY',      'Máy huỷ tài liệu',                'Cái',   'Thiết bị',       2350000, 2990000, 10, 1,   1),
  (23, 'PT-CA-PHE',       'Cà phê rang xay 500g',            'Gói',   'Pantry',         98000,   135000,  8,  20,  1),
  (24, 'PT-TRA-TUI',      'Trà túi lọc (hộp 25 túi)',        'Hộp',   'Pantry',         32000,   45000,   8,  20,  1),
  (25, 'PT-NUOC-SUOI',    'Nước suối 500ml (thùng 24 chai)', 'Thùng', 'Pantry',         86000,   110000,  8,  30,  1),
  (26, 'PT-DUONG',        'Đường cát trắng 1kg',             'Gói',   'Pantry',         24000,   32000,   5,  10,  1),
  (27, 'PT-LY-GIAY',      'Ly giấy (lốc 50 cái)',            'Lốc',   'Pantry',         27000,   39000,   10, 20,  1),
  (28, 'NT-GHE-XOAY',     'Ghế xoay văn phòng',              'Cái',   'Nội thất',       890000,  1290000, 10, 4,   1),
  (29, 'NT-BAN-60',       'Bàn làm việc 1m2',                'Cái',   'Nội thất',       1450000, 1990000, 10, 2,   1),
  (30, 'TB-FAX-CU',       'Máy fax (ngừng kinh doanh)',      'Cái',   'Thiết bị',       1800000, 2400000, 10, 0,   0);

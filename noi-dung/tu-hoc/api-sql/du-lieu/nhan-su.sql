-- Dữ liệu luyện tập: NHÂN SỰ – LƯƠNG (dùng cho Bài 5)
-- Dữ liệu giả, có cài sẵn lỗi để bạn tự tìm. Chạy lại bao nhiêu lần cũng được.
-- Cách dùng: dán TOÀN BỘ file này vào sqliteonline.com (chọn SQLite) hoặc DB Browser for SQLite, bấm Run một lần.

DROP TABLE IF EXISTS bang_luong;
DROP TABLE IF EXISTS nhan_vien;

CREATE TABLE nhan_vien (
  id          INTEGER PRIMARY KEY,
  ma_nv       TEXT,            -- quy tắc: không trùng
  ho_ten      TEXT,
  email       TEXT,            -- quy tắc: không trùng
  phong_ban   TEXT,
  trang_thai  TEXT,            -- DANG_LAM hoặc DA_NGHI
  ngay_vao    TEXT,
  ngay_nghi   TEXT             -- chỉ có khi DA_NGHI
);

CREATE TABLE bang_luong (
  id             INTEGER PRIMARY KEY,
  nhan_vien_id   INTEGER,
  thang          TEXT,         -- dạng YYYY-MM
  luong_co_ban   INTEGER,
  phu_cap        INTEGER,      -- có thể chưa nhập (NULL)
  khau_tru       INTEGER,
  thuc_nhan      INTEGER       -- quy tắc: = luong_co_ban + phu_cap - khau_tru
);

INSERT INTO nhan_vien VALUES
 ( 1, 'NV001', 'Ngô Thanh Tùng',   'tung.ngo@cty.vn',    'Kỹ thuật',   'DANG_LAM', '2022-03-01', NULL),
 ( 2, 'NV002', 'Lý Mai Anh',       'anh.ly@cty.vn',      'Kỹ thuật',   'DANG_LAM', '2022-06-15', NULL),
 ( 3, 'NV003', 'Trịnh Văn Bảo',    'bao.trinh@cty.vn',   'Kỹ thuật',   'DA_NGHI',  '2023-01-09', '2026-09-30'),
 ( 4, 'NV004', 'Trần Đức Minh',    'minh.tran@cty.vn',   'Kỹ thuật',   'DANG_LAM', '2023-04-03', NULL),
 ( 5, 'NV005', 'Phan Thị Ngọc',    'ngoc.phan@cty.vn',   'Kinh doanh', 'DANG_LAM', '2023-08-21', NULL),
 ( 6, 'NV006', 'Đỗ Hải Nam',       'nam.do@cty.vn',      'Kinh doanh', 'DANG_LAM', '2024-01-02', NULL),
 ( 7, 'NV007', 'Mạc Thu Trang',    'trang.mac@cty.vn',   'Kinh doanh', 'DA_NGHI',  '2024-02-19', '2026-06-30'),
 ( 8, 'NV008', 'Võ Quang Khải',    'khai.vo@cty.vn',     'Nhân sự',    'DANG_LAM', '2024-05-06', NULL),
 ( 9, 'NV009', 'Hà Phương Linh',   'linh.ha@cty.vn',     'Nhân sự',    'DANG_LAM', '2024-09-16', NULL),
 (10, 'NV010', 'Tạ Gia Huy',       'huy.ta@cty.vn',      'Kỹ thuật',   'DANG_LAM', '2025-02-10', NULL),
 (11, 'NV011', 'Trần Nhật Minh',   'minh.tran@cty.vn',   'Kỹ thuật',   'DANG_LAM', '2025-07-01', NULL),
 (12, 'NV007', 'Châu Bảo Ngân',    'ngan.chau@cty.vn',   'Kinh doanh', 'DANG_LAM', '2026-03-09', NULL);

INSERT INTO bang_luong VALUES
 ( 1,  1, '2026-11', 25000000, 2000000, 2500000, 24500000),
 ( 2,  2, '2026-11', 22000000, 1500000, 2200000, 21300000),
 ( 3,  3, '2026-11', 20000000, 1000000, 2000000, 19000000),
 ( 4,  4, '2026-11', 18000000, 1000000, 1800000, 17200000),
 ( 5,  5, '2026-11', 15000000, 3000000, 1500000, 16500000),
 ( 6,  6, '2026-11', 15000000, 3000000, 1500000, 15000000),
 ( 8,  8, '2026-11', 14000000,  500000, 1400000, 13100000),
 ( 9,  9, '2026-11', 13000000,    NULL, 1300000, 11700000),
 (10, 10, '2026-11', 16000000, 1000000, 1600000, 15400000),
 (11, 11, '2026-11', 16000000, 1000000, 1600000, 15400000),
 (12, 12, '2026-11', 12000000, 2000000, 1200000, 12800000);

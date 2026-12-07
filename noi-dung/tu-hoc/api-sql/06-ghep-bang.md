---
so: 6
title: Ghép bảng — tìm đơn hàng "mồ côi" và vận đơn đi sai thứ tự
mota: Domain giao vận — JOIN, LEFT JOIN, bẫy nhân dòng, và 5 loại lỗi dữ liệu chỉ thấy được khi nối nhiều bảng.
---

Domain bài này: **giao vận** — đơn hàng, chi tiết đơn, vận đơn, lịch sử vận chuyển. Những lỗi khó nhất thường không nằm trong một bảng, mà nằm ở **chỗ nối giữa hai bảng**: đơn đã thanh toán mà không có vận đơn, vận đơn trỏ tới đơn không tồn tại.

## 6.1 Nạp dữ liệu

> ✅ **Làm ngay:** tải [giao-van.sql](../du-lieu/giao-van.sql), dán toàn bộ vào sqliteonline.com, **Run**. Chạy `SELECT * FROM don_hang;` — thấy 10 đơn là xong.

| Bảng | Có gì | Nối với |
|---|---|---|
| `don_hang` | id, ma_don, khach_hang, trang_thai, tong_tien, ngay_tao | — |
| `chi_tiet_don` | id, **don_id**, san_pham, so_luong, don_gia | `don_id` → `don_hang.id` |
| `van_don` | id, ma_van_don, **don_id**, ngay_tao | `don_id` → `don_hang.id` |
| `su_kien_van_don` | id, **van_don_id**, trang_thai, thoi_gian | `van_don_id` → `van_don.id` |

Quy tắc nghiệp vụ:

1. Đơn `DA_THANH_TOAN` **phải có** vận đơn.
2. Đơn `DA_HUY` **không được có** vận đơn.
3. Vận đơn phải thuộc về một đơn **có thật**.
4. `tong_tien` của đơn = tổng `so_luong × don_gia` của các dòng chi tiết.
5. Lịch sử vận chuyển luôn theo thứ tự: `DA_LAY_HANG` → `DANG_VAN_CHUYEN` → `DA_GIAO`.

## 6.2 JOIN — ghép theo cột chung

Bảng vận đơn chỉ có `don_id`, không có mã đơn. Muốn thấy "vận đơn VD-5001 thuộc đơn DH-1001" thì phải ghép hai bảng:

```sql
SELECT d.ma_don, v.ma_van_don
FROM don_hang d
JOIN van_don v ON v.don_id = d.id;
```

- `don_hang d` — đặt tên tắt `d` cho bảng, đỡ gõ dài. `d.ma_don` là "cột `ma_don` của bảng `d`".
- `ON v.don_id = d.id` — **ghép dòng nào với dòng nào**. Đây là phần quan trọng nhất; ghép sai cột là kết quả vô nghĩa.

Giống Excel dùng `VLOOKUP` kéo thông tin từ sheet này sang sheet kia theo một mã chung.

## 6.3 JOIN thường bỏ rơi ai — và LEFT JOIN giữ lại

`JOIN` (đầy đủ là `INNER JOIN`) chỉ giữ những dòng **khớp ở cả hai bên**. Đơn nào không có vận đơn sẽ **biến mất khỏi kết quả, không ai báo**.

`LEFT JOIN` giữ **mọi dòng của bảng bên trái**. Dòng nào không khớp thì các cột bên phải để trống (`NULL`):

```sql
SELECT d.ma_don, d.trang_thai, v.ma_van_don
FROM don_hang d
LEFT JOIN van_don v ON v.don_id = d.id;
```

Chạy thử: có vài đơn với `ma_van_don` trống. Thêm `WHERE v.id IS NULL` là ra **chỉ những đơn không có vận đơn**. Đây là công thức tìm bản ghi "mồ côi" — công thức bạn sẽ dùng nhiều nhất trong bài.

```
LEFT JOIN <bảng cần có> ON <điều kiện nối>
WHERE <cột id của bảng cần có> IS NULL
```

## 6.4 Săn lỗi

> ✅ **Làm ngay:** viết câu SQL cho từng câu hỏi, ghi kết quả và quy tắc bị vi phạm. Làm hết rồi mới mở đáp án.
>
> 1. Liệt kê mã đơn kèm mã vận đơn (JOIN thường). Đếm: có mấy đơn? Vì sao ít hơn 10?
> 2. Đơn nào **đã thanh toán mà chưa có vận đơn**? (quy tắc 1)
> 3. Có vận đơn nào thuộc **đơn đã huỷ**? (quy tắc 2)
> 4. Có vận đơn nào trỏ tới **đơn không tồn tại**? Gợi ý: lần này bảng "bên trái" là `van_don`. (quy tắc 3)
> 5. Đơn nào có **tổng tiền không khớp** với chi tiết? Gợi ý: JOIN với `chi_tiet_don`, `GROUP BY` theo đơn, so bằng `HAVING`. (quy tắc 4)
> 6. *Thử thách:* vận đơn nào có sự kiện `DA_GIAO` xảy ra **trước** `DANG_VAN_CHUYEN`? Gợi ý: ghép bảng `su_kien_van_don` **với chính nó** — một bản lấy dòng `DA_GIAO`, một bản lấy dòng `DANG_VAN_CHUYEN`. (quy tắc 5)

<details>
<summary>Đáp án</summary>

```sql
-- 1. JOIN thường → 7 dòng.
--    3 đơn bị rơi: DH-1004, DH-1005, DH-1007 — vì không có vận đơn.
SELECT d.ma_don, v.ma_van_don
FROM don_hang d JOIN van_don v ON v.don_id = d.id;

-- 2. Đã thanh toán nhưng chưa có vận đơn → DH-1004, DH-1007
SELECT d.ma_don
FROM don_hang d
LEFT JOIN van_don v ON v.don_id = d.id
WHERE d.trang_thai = 'DA_THANH_TOAN' AND v.id IS NULL;

-- 3. Vận đơn của đơn đã huỷ → VD-5009 (đơn DH-1009)
SELECT v.ma_van_don, d.ma_don
FROM van_don v JOIN don_hang d ON d.id = v.don_id
WHERE d.trang_thai = 'DA_HUY';

-- 4. Vận đơn mồ côi → VD-5099, trỏ tới đơn số 99 không tồn tại
SELECT v.ma_van_don, v.don_id
FROM van_don v
LEFT JOIN don_hang d ON d.id = v.don_id
WHERE d.id IS NULL;

-- 5. Tổng tiền lệch → DH-1003: ghi 900.000, chi tiết cộng lại 870.000
SELECT d.ma_don, d.tong_tien, SUM(c.so_luong * c.don_gia) AS tong_chi_tiet
FROM don_hang d
JOIN chi_tiet_don c ON c.don_id = d.id
GROUP BY d.id
HAVING d.tong_tien <> SUM(c.so_luong * c.don_gia);

-- 6. Sai thứ tự → VD-5003: đã giao lúc 09:00 ngày 04/11,
--    nhưng 18:00 cùng ngày mới "đang vận chuyển"
SELECT v.ma_van_don, g.thoi_gian AS luc_giao, c.thoi_gian AS luc_van_chuyen
FROM su_kien_van_don g
JOIN su_kien_van_don c ON c.van_don_id = g.van_don_id
JOIN van_don v ON v.id = g.van_don_id
WHERE g.trang_thai = 'DA_GIAO'
  AND c.trang_thai = 'DANG_VAN_CHUYEN'
  AND g.thoi_gian < c.thoi_gian;
```

Câu 1 là bài học quan trọng nhất: nếu màn hình "Danh sách đơn kèm vận đơn" được viết bằng JOIN thường, thì 3 đơn kia **không bao giờ xuất hiện** — không lỗi, không cảnh báo, chỉ âm thầm thiếu. Tester đếm `SELECT COUNT(*) FROM don_hang` rồi so với số dòng trên màn hình là bắt được.
</details>

## 6.5 Bẫy nhân dòng

> ✅ **Làm ngay:** chạy hai câu sau, so kết quả.
>
> ```sql
> SELECT COUNT(*) FROM don_hang;
> SELECT COUNT(*) FROM don_hang d JOIN chi_tiet_don c ON c.don_id = d.id;
> ```

<details>
<summary>Giải thích</summary>

Câu đầu ra **10**, câu sau ra **12**. Đơn DH-1003 và DH-1010 mỗi đơn có 2 dòng chi tiết, nên sau khi ghép, mỗi đơn đó **xuất hiện 2 lần**.

Hệ quả: nếu ai đó viết `SUM(d.tong_tien)` sau khi JOIN với chi tiết, tổng doanh thu sẽ bị **cộng trùng** tiền của hai đơn đó. Đây là bug báo cáo rất hay gặp. Khi thấy con số báo cáo "to hơn thực tế", nghĩ ngay tới bẫy này.

Muốn đếm số đơn sau khi JOIN thì dùng `COUNT(DISTINCT d.id)`.
</details>

## 6.6 Quay lại Bài 5 — làm trong một câu

Ở Bài 5, bạn tìm "người đã nghỉ mà vẫn có lương" bằng 2 bước. Với JOIN, làm một câu. Nạp lại [nhan-su.sql](../du-lieu/nhan-su.sql) rồi:

```sql
SELECT n.ma_nv, n.ho_ten, n.ngay_nghi, b.thang, b.thuc_nhan
FROM bang_luong b
JOIN nhan_vien n ON n.id = b.nhan_vien_id
WHERE n.trang_thai = 'DA_NGHI';
```

Tương tự, câu thử thách số 8 của Bài 4 (giao dịch sau ngày đóng tài khoản) cũng làm được trong một câu. Tự thử với [ngan-hang.sql](../du-lieu/ngan-hang.sql).

<details>
<summary>Đáp án câu Bài 4</summary>

```sql
SELECT t.so_tk, t.ngay_dong, g.id, g.so_tien, g.thoi_gian
FROM giao_dich g
JOIN tai_khoan t ON t.id = g.tk_id
WHERE t.trang_thai = 'DONG' AND g.thoi_gian > t.ngay_dong;
-- 1 dòng: tài khoản 1000004, nạp 300.000 ngày 09/11/2026
```
</details>

## Bạn đã qua bài này nếu…

- Viết được JOIN với điều kiện ON đúng.
- Tìm được bản ghi mồ côi bằng `LEFT JOIN … WHERE … IS NULL`.
- Biết JOIN thường âm thầm bỏ rơi dòng, và JOIN với bảng chi tiết làm nhân dòng.

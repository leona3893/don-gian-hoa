---
so: 4
title: SQL — câu SELECT đầu tiên, và đi tìm dữ liệu sai
mota: Domain ngân hàng — tải dữ liệu mẫu, học SELECT, WHERE, LIKE, NULL, ORDER BY, rồi tự tìm 8 lỗi dữ liệu được cài sẵn.
---

Domain bài này: **ngân hàng** — khách hàng, tài khoản, giao dịch. Dữ liệu giả, **được cài sẵn 8 lỗi** để bạn tự tìm.

## 4.1 Database nhìn giống Excel

Một database gồm nhiều **bảng**. Mỗi bảng giống một sheet Excel:

- mỗi **dòng** là một bản ghi (một khách hàng, một giao dịch);
- mỗi **cột** là một thông tin (họ tên, số dư…);
- cột `id` là mã riêng của từng dòng, không trùng.

Bộ dữ liệu ngân hàng có 3 bảng:

| Bảng | Có gì | Quy tắc nghiệp vụ |
|---|---|---|
| `khach_hang` | id, ho_ten, cccd, email, ngay_tao | CCCD bắt buộc có. Email phải hợp lệ |
| `tai_khoan` | id, so_tk, khach_id, so_du, trang_thai, ngay_mo, ngay_dong | Số dư không được âm. `DONG` = đã đóng |
| `giao_dich` | id, tk_id, loai, so_tien, thoi_gian, ghi_chu | Số tiền luôn lớn hơn 0. Không có giao dịch ở tương lai, không có giao dịch sau khi tài khoản đóng |

`khach_id` trong bảng tài khoản trỏ tới `id` của bảng khách hàng; `tk_id` trong bảng giao dịch trỏ tới `id` của bảng tài khoản. Đó là cách các bảng "nối" với nhau — Bài 6 sẽ dùng.

## 4.2 Nạp dữ liệu

> ✅ **Làm ngay:**
>
> 1. Tải file [ngan-hang.sql](../du-lieu/ngan-hang.sql) (chuột phải → Lưu liên kết, hoặc mở ra rồi Ctrl+A, Ctrl+C).
> 2. Mở [sqliteonline.com](https://sqliteonline.com), chọn **SQLite** ở cột trái.
> 3. Dán **toàn bộ** nội dung file vào ô soạn thảo, bấm **Run**.
> 4. Xoá hết, gõ `SELECT * FROM khach_hang;` rồi **Run**. Thấy 8 khách hàng là xong.
>
> Tải lại trang là mất dữ liệu — chỉ cần chạy lại file. File chạy lại bao nhiêu lần cũng được.

## 4.3 Câu SELECT đọc như tiếng Việt

```sql
SELECT ho_ten, email        -- lấy những cột nào  (* = lấy hết)
FROM khach_hang             -- từ bảng nào
WHERE id = 3                -- với điều kiện gì   (không có = lấy mọi dòng)
ORDER BY ho_ten             -- sắp xếp theo gì    (thêm DESC = giảm dần)
LIMIT 5;                    -- lấy tối đa mấy dòng
```

Chỉ `SELECT` và `FROM` là bắt buộc. Thứ tự các phần luôn như trên.

### Điều kiện trong WHERE

| Viết | Nghĩa | Ví dụ |
|---|---|---|
| `=`, `<>` | bằng, khác | `trang_thai = 'DONG'` |
| `<`, `>`, `<=`, `>=` | so sánh | `so_du < 0` |
| `AND`, `OR` | và, hoặc | `so_du > 0 AND trang_thai = 'MO'` |
| `LIKE` | giống mẫu: `%` thay cho "bất kỳ chữ nào" | `ho_ten LIKE 'Nguyễn%'` — bắt đầu bằng Nguyễn |
| `IS NULL` | ô trống, chưa có giá trị | `ngay_dong IS NULL` |

Chữ đặt trong **nháy đơn** `'...'`. Số thì không cần nháy.

### Bẫy số một: NULL

`NULL` nghĩa là **"không biết"**, không phải số 0, cũng không phải chữ rỗng. Vì "không biết" thì không so sánh được, nên:

```sql
-- Sai: luôn ra 0 dòng, dù có người thiếu CCCD
SELECT * FROM khach_hang WHERE cccd = NULL;

-- Đúng
SELECT * FROM khach_hang WHERE cccd IS NULL;
```

Còn chuỗi rỗng `''` là "có, nhưng trống" — một thứ khác hẳn. Giao diện có thể hiển thị hai thứ này giống hệt nhau (ô trống), nhưng database coi là khác. Muốn bắt cả hai:

```sql
WHERE cccd IS NULL OR cccd = ''
```

## 4.4 Săn lỗi dữ liệu

> ✅ **Làm ngay:** viết câu SQL cho từng câu hỏi. Mỗi câu ghi lại kết quả và **quy tắc nào bị vi phạm**. Làm hết rồi mới mở đáp án.
>
> 1. Tài khoản nào đang **âm tiền**?
> 2. Giao dịch nào có **số tiền không hợp lệ**?
> 3. Khách hàng nào **thiếu CCCD**? (Có 2 người — nếu bạn chỉ ra 1, đọc lại bẫy NULL.)
> 4. Khách hàng nào có **email sai định dạng** (không có `@`)?
> 5. Giao dịch nào có thời gian **ở tương lai**?
> 6. **5 giao dịch lớn nhất** là những giao dịch nào?
> 7. Liệt kê khách hàng **họ Nguyễn**.
> 8. *Thử thách:* có tài khoản nào **đã đóng nhưng vẫn phát sinh giao dịch sau ngày đóng**? Gợi ý: làm 2 bước — tìm các tài khoản đã đóng và ngày đóng, rồi tìm giao dịch của từng tài khoản sau ngày đó.

<details>
<summary>Đáp án</summary>

```sql
-- 1. Tài khoản âm tiền → 1000003 (-350.000)
SELECT so_tk, so_du FROM tai_khoan WHERE so_du < 0;

-- 2. Số tiền không hợp lệ → giao dịch 8 (0 đồng) và 11 (-200.000)
SELECT id, so_tien, ghi_chu FROM giao_dich WHERE so_tien <= 0;

-- 3. Thiếu CCCD → khách 3 (NULL) và khách 4 (chuỗi rỗng)
SELECT id, ho_ten, cccd FROM khach_hang WHERE cccd IS NULL OR cccd = '';

-- 4. Email sai → khách 5: duc.hoang.vd.com
SELECT id, email FROM khach_hang WHERE email NOT LIKE '%@%';

-- 5. Giao dịch ở tương lai → giao dịch 14, năm 2030
SELECT id, thoi_gian FROM giao_dich WHERE thoi_gian > date('now');

-- 6. 5 giao dịch lớn nhất
SELECT id, loai, so_tien, thoi_gian FROM giao_dich ORDER BY so_tien DESC LIMIT 5;

-- 7. Họ Nguyễn → Nguyễn Văn An, Nguyễn Lan Hương
SELECT ho_ten FROM khach_hang WHERE ho_ten LIKE 'Nguyễn%';

-- 8. Bước 1: tài khoản đã đóng → tk 4 (đóng 31/10/2026), tk 7 (đóng 30/09/2026)
SELECT id, so_tk, ngay_dong FROM tai_khoan WHERE trang_thai = 'DONG';
--    Bước 2: giao dịch sau ngày đóng
--    tk 4 → 1 dòng: nạp 300.000 ngày 09/11, sau khi đã đóng → lỗi
SELECT * FROM giao_dich WHERE tk_id = 4 AND thoi_gian > '2026-10-31';
--    tk 7 → 0 dòng → tài khoản 7 đúng
SELECT * FROM giao_dich WHERE tk_id = 7 AND thoi_gian > '2026-09-30';
```

Câu 5: `date('now')` là cách SQLite lấy ngày hôm nay. Database khác viết khác (MySQL dùng `NOW()`, SQL Server dùng `GETDATE()`) — ý tưởng giống nhau.

Câu 6 có một điều đáng chú ý: giao dịch năm 2030 lọt vào top 5. Báo cáo "giao dịch lớn nhất tháng" của ngân hàng có thể đang hiển thị một giao dịch không có thật — lỗi dữ liệu kéo theo lỗi báo cáo.

Câu 8 làm 2 bước hơi thủ công. Bài 6 sẽ dạy cách làm trong một câu.
</details>

## 4.5 Mỗi lỗi dữ liệu là một câu hỏi cho giao diện và API

Tìm được lỗi trong database mới là nửa việc. Nửa còn lại: **dữ liệu sai này lọt vào bằng đường nào?**

| Lỗi tìm được | Câu hỏi tiếp theo |
|---|---|
| Số dư âm | Màn hình rút tiền có chặn rút quá số dư không? Gửi thẳng API thì sao? |
| Thiếu CCCD | Form mở tài khoản có bắt buộc ô CCCD không? API có kiểm không? |
| Email sai | Form có kiểm định dạng email không? Hay chỉ kiểm ở giao diện? |
| Giao dịch sau khi đóng tài khoản | API nạp tiền có kiểm trạng thái tài khoản không? |

Đây là cách ba lớp nối với nhau: SQL tìm ra **triệu chứng**, F12 và Postman tìm ra **chỗ lọt**.

> ✅ **Làm ngay:** chọn 2 lỗi bạn thấy nghiêm trọng nhất, mỗi lỗi viết 2 test case — một cho giao diện, một cho API — để kiểm xem dữ liệu sai đó lọt vào từ đâu.

## Bạn đã qua bài này nếu…

- Nạp được dữ liệu và viết được SELECT có WHERE, LIKE, ORDER BY, LIMIT.
- Phân biệt được `NULL` và chuỗi rỗng, và biết vì sao `= NULL` luôn ra 0 dòng.
- Từ một lỗi dữ liệu, nghĩ ra được test case cho giao diện và API.

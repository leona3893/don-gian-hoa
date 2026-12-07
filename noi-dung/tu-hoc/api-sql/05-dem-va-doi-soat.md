---
so: 5
title: Đếm và đối soát — con số trên màn hình có đúng không?
mota: Domain nhân sự – lương — COUNT, SUM, GROUP BY, HAVING để kiểm dashboard, tìm dữ liệu trùng, và lần ra vì sao tổng lương lệch 17,5 triệu.
---

Domain bài này: **nhân sự – lương**. Rất nhiều bug nằm ở **con số**: dashboard ghi 6 người mà thật ra 5, báo cáo tổng tiền lệch vài triệu. Mắt thường không kiểm nổi — SQL thì vài giây.

## 5.1 Nạp dữ liệu

> ✅ **Làm ngay:** tải [nhan-su.sql](../du-lieu/nhan-su.sql), dán toàn bộ vào sqliteonline.com, **Run**. Rồi chạy `SELECT * FROM nhan_vien;` — thấy 12 dòng là xong.

| Bảng | Có gì | Quy tắc nghiệp vụ |
|---|---|---|
| `nhan_vien` | id, ma_nv, ho_ten, email, phong_ban, trang_thai, ngay_vao, ngay_nghi | Mã nhân viên và email không trùng. `DA_NGHI` = đã nghỉ việc |
| `bang_luong` | id, nhan_vien_id, thang, luong_co_ban, phu_cap, khau_tru, thuc_nhan | `thuc_nhan = luong_co_ban + phu_cap − khau_tru`. Người đã nghỉ thì không có lương các tháng sau |

## 5.2 Năm hàm tính toán

| Hàm | Làm gì | Ví dụ |
|---|---|---|
| `COUNT(*)` | Đếm số dòng | `SELECT COUNT(*) FROM nhan_vien;` |
| `SUM(cot)` | Cộng tổng | `SELECT SUM(thuc_nhan) FROM bang_luong;` |
| `AVG(cot)` | Trung bình | `SELECT AVG(luong_co_ban) FROM bang_luong;` |
| `MIN(cot)`, `MAX(cot)` | Nhỏ nhất, lớn nhất | `SELECT MAX(thuc_nhan) FROM bang_luong;` |

## 5.3 GROUP BY — gom lại để tính

`GROUP BY` chia dữ liệu thành từng nhóm rồi tính cho **mỗi nhóm**:

```sql
SELECT phong_ban, COUNT(*)
FROM nhan_vien
GROUP BY phong_ban;
```

Đọc là: "với mỗi phòng ban, đếm số người". Ra 3 dòng, mỗi phòng một dòng.

> 💡 Dễ nhầm: **GROUP BY là GOM lại để TÍNH**, **ORDER BY là SẮP XẾP để XEM**. Một cái làm ít dòng đi, một cái chỉ đổi thứ tự.

### HAVING — lọc sau khi đã gom

`WHERE` lọc **từng dòng** trước khi gom. `HAVING` lọc **từng nhóm** sau khi gom. Công dụng số một của tester: **tìm dữ liệu trùng**.

```sql
SELECT email, COUNT(*)
FROM nhan_vien
GROUP BY email
HAVING COUNT(*) > 1;      -- chỉ giữ những email xuất hiện hơn 1 lần
```

> ⚠️ `SELECT DISTINCT email` **không** tìm ra trùng — nó chỉ ẩn bản trùng đi. Tìm trùng thì luôn dùng `GROUP BY … HAVING COUNT(*) > 1`.

## 5.4 Đối soát dashboard

Dashboard nhân sự đang hiển thị:

> **Nhân viên đang làm việc** — Kỹ thuật: **6** · Kinh doanh: **4** · Nhân sự: **2**

> ✅ **Làm ngay:**
>
> 1. Đếm số nhân viên **đang làm việc** theo từng phòng ban bằng SQL.
> 2. So với dashboard. Phòng nào lệch?
> 3. Đoán xem dashboard đang đếm sai kiểu gì. Thử viết lại câu SQL để ra **đúng** con số dashboard đang hiển thị.

<details>
<summary>Đáp án</summary>

```sql
-- Đếm đúng: chỉ người đang làm
SELECT phong_ban, COUNT(*)
FROM nhan_vien
WHERE trang_thai = 'DANG_LAM'
GROUP BY phong_ban;
-- Kinh doanh 3 · Kỹ thuật 5 · Nhân sự 2

-- Ra đúng con số dashboard: bỏ điều kiện trạng thái
SELECT phong_ban, COUNT(*) FROM nhan_vien GROUP BY phong_ban;
-- Kinh doanh 4 · Kỹ thuật 6 · Nhân sự 2
```

Dashboard đang **đếm cả người đã nghỉ việc**. Kỹ thuật và Kinh doanh mỗi phòng có 1 người đã nghỉ nên lệch 1; Nhân sự không ai nghỉ nên trùng khớp — đó là lý do bug kiểu này hay lọt: kiểm đúng một phòng thì thấy ổn.

Bug report ghi được câu SQL thứ hai ("dashboard đang ra đúng con số của câu này — tức là thiếu điều kiện trạng thái") thì dev sửa trong 5 phút.
</details>

## 5.5 Tìm trùng và bẫy NULL

> ✅ **Làm ngay:**
>
> 1. Có **email** nào bị trùng không? Của những ai?
> 2. Có **mã nhân viên** nào bị trùng không?
> 3. Chạy `SELECT COUNT(*), COUNT(phu_cap) FROM bang_luong;` — vì sao hai con số khác nhau?
> 4. Tìm những dòng lương có **thực nhận sai công thức**.

<details>
<summary>Đáp án</summary>

```sql
-- 1. Email trùng → minh.tran@cty.vn (2 người: Trần Đức Minh và Trần Nhật Minh)
SELECT email, COUNT(*) FROM nhan_vien GROUP BY email HAVING COUNT(*) > 1;

-- 2. Mã trùng → NV007 (Mạc Thu Trang đã nghỉ, và Châu Bảo Ngân mới vào)
SELECT ma_nv, COUNT(*) FROM nhan_vien GROUP BY ma_nv HAVING COUNT(*) > 1;
```

Câu 2 là bug kinh điển: hệ thống **tái dùng mã của người đã nghỉ** cho người mới. Mọi lịch sử chấm công, lương của NV007 cũ giờ có thể bị gán nhầm cho người mới.

**Câu 3:** ra `11` và `10`. `COUNT(*)` đếm mọi dòng; `COUNT(phu_cap)` chỉ đếm những dòng **có** phụ cấp — bỏ qua `NULL`. Có 1 người chưa được nhập phụ cấp (dòng id 9).

**Câu 4:**

```sql
SELECT id, nhan_vien_id, luong_co_ban, phu_cap, khau_tru, thuc_nhan
FROM bang_luong
WHERE thuc_nhan <> luong_co_ban + phu_cap - khau_tru;
-- 1 dòng: id 6. Đúng ra 15.000.000 + 3.000.000 − 1.500.000 = 16.500.000,
--          nhưng ghi 15.000.000
```

Nhưng câu này có một **lỗ hổng âm thầm**: dòng id 9 có `phu_cap = NULL`, nên `luong_co_ban + NULL - khau_tru` ra `NULL`, phép so sánh ra "không biết", và dòng đó **bị bỏ qua mà không báo gì**. Câu kiểm của bạn chưa từng kiểm dòng 9. Cách kiểm đủ:

```sql
WHERE thuc_nhan <> luong_co_ban + COALESCE(phu_cap, 0) - khau_tru
```

`COALESCE(phu_cap, 0)` nghĩa là "nếu phụ cấp trống thì coi là 0". Lần này dòng 9 được kiểm thật — và nó đúng. Bài học: **câu SQL không báo lỗi chưa chắc đã kiểm hết.**
</details>

## 5.6 Thử thách: tổng lương lệch 17,5 triệu

Phòng kế toán tính tay tổng thực nhận tháng 11/2026 của **nhân viên đang làm việc**, theo đúng công thức, ra **164.400.000**. Hệ thống báo cáo lại ghi một con số khác.

> ✅ **Làm ngay:**
>
> 1. Tính tổng `thuc_nhan` của tháng `2026-11` trong bảng lương. Lệch với kế toán bao nhiêu?
> 2. Giải thích **từng đồng** của khoản lệch đó. Gợi ý: có 2 nguyên nhân, bạn đã gặp cả hai trong bài này.

<details>
<summary>Đáp án</summary>

```sql
SELECT SUM(thuc_nhan) FROM bang_luong WHERE thang = '2026-11';
-- 181.900.000 → lệch 17.500.000 so với kế toán
```

Tìm nguyên nhân thứ nhất — có ai đã nghỉ mà vẫn có lương tháng 11? Làm 2 bước:

```sql
SELECT id, ma_nv, ho_ten, ngay_nghi FROM nhan_vien WHERE trang_thai = 'DA_NGHI';
-- id 3 (nghỉ 30/09/2026) và id 7 (nghỉ 30/06/2026)

SELECT * FROM bang_luong WHERE thang = '2026-11' AND nhan_vien_id IN (3, 7);
-- 1 dòng: nhân viên 3 vẫn được tính lương 19.000.000
```

Nguyên nhân thứ hai là dòng id 6 ở câu 5.5: ghi thiếu 1.500.000.

Ghép lại: 181.900.000 − 19.000.000 (lương của người đã nghỉ) + 1.500.000 (dòng ghi thiếu) = **164.400.000** — khớp kế toán từng đồng.

Đối soát là vậy: **không dừng ở "lệch"**, mà chỉ ra được lệch vì đâu, bao nhiêu, ở dòng nào.
</details>

## 5.7 Trò chơi: database chặn hay giao diện chặn?

Một dữ liệu sai có thể bị chặn ở 3 chỗ: giao diện, API, hoặc chính database (bằng ràng buộc như "không được trùng", "không được trống"). Với mỗi tình huống dưới, đoán xem **nên** chặn ở đâu, và nếu chỉ chặn ở giao diện thì rủi ro gì:

| Tình huống | Nên chặn ở |
|---|---|
| Email nhân viên bị trùng | ? |
| Mã nhân viên bị tái dùng | ? |
| Ngày nghỉ việc trước ngày vào làm | ? |
| Lương cơ bản âm | ? |

<details>
<summary>Gợi ý</summary>

Nguyên tắc: **chặn ở mọi lớp có thể, và chắc chắn ở lớp sâu nhất**. Giao diện chặn để người dùng thấy lỗi ngay; API chặn vì có nhiều đường gửi dữ liệu vào; database chặn (ví dụ ràng buộc `UNIQUE` cho email và mã nhân viên) là lưới cuối cùng — kể cả khi có ai chạy SQL tay vào.

Một tình huống đáng thử khi test: database chặn được (báo lỗi trùng), nhưng API không bắt lỗi đó mà trả **500**, và giao diện hiện "Đã có lỗi xảy ra" chung chung. Dữ liệu an toàn, nhưng người dùng không biết mình sai ở đâu → vẫn là bug, ở lớp API và giao diện.
</details>

## Bạn đã qua bài này nếu…

- Dùng được COUNT, SUM, GROUP BY để kiểm một con số trên màn hình.
- Tìm được dữ liệu trùng bằng `GROUP BY … HAVING COUNT(*) > 1`.
- Biết `COUNT(cot)` và phép tính với `NULL` có thể âm thầm bỏ sót dòng.
- Giải thích được một khoản lệch tới từng nguyên nhân.

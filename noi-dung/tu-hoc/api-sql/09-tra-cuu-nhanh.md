---
so: 9
title: Tra cứu nhanh — status code, SQL mẫu, checklist ba lớp
mota: Một trang để mở cạnh màn hình khi làm việc: mã trạng thái, các câu SQL tester hay dùng, mẹo Postman, và checklist trước khi gửi bug.
---

## Status code

| Mã | Nghĩa | Gợi ý cho tester |
|---|---|---|
| 200 OK | Thành công | Vẫn phải đọc response — 200 có thể đi kèm dữ liệu sai |
| 201 Created | Tạo mới thành công | Tạo xong thì GET lại để chắc đã lưu |
| 204 No Content | Thành công, không trả gì | Hay gặp khi xoá |
| 400 Bad Request | Dữ liệu gửi lên sai | Đúng khi bạn cố tình gửi sai |
| 401 Unauthorized | Chưa đăng nhập, token hết hạn | Đăng nhập sai mà trả 200 là bug |
| 403 Forbidden | Đăng nhập rồi nhưng không có quyền | Thử bằng tài khoản quyền thấp |
| 404 Not Found | Không có thứ bạn tìm | Đúng sau khi xoá; sai nếu dữ liệu vẫn còn |
| 409 Conflict | Trùng, xung đột | Ví dụ email đã tồn tại |
| 422 Unprocessable | Đúng định dạng nhưng sai quy tắc | Nhiều API dùng thay 400 |
| 500 Server Error | Server hỏng | **Luôn là bug** — dữ liệu sai phải trả 4xx, không được làm sập server |
| 502 / 503 / 504 | Server phía sau không trả lời kịp | Thường do hạ tầng; báo kèm thời điểm |

## SQL tester hay dùng

```sql
-- Bản ghi vừa tạo trên giao diện
SELECT * FROM don_hang WHERE ma_don = 'DH-1024';

-- Mới nhất trước
SELECT * FROM don_hang ORDER BY ngay_tao DESC LIMIT 5;

-- Ô trống: bắt cả NULL lẫn chuỗi rỗng
SELECT * FROM khach_hang WHERE cccd IS NULL OR cccd = '';

-- Tìm theo mẫu
SELECT * FROM khach_hang WHERE email NOT LIKE '%@%';

-- Đếm theo nhóm để so với dashboard
SELECT trang_thai, COUNT(*) FROM don_hang GROUP BY trang_thai;

-- Dữ liệu trùng
SELECT email, COUNT(*) FROM nhan_vien GROUP BY email HAVING COUNT(*) > 1;

-- Bản ghi mồ côi: có cha mà thiếu con
SELECT d.ma_don FROM don_hang d
LEFT JOIN van_don v ON v.don_id = d.id
WHERE v.id IS NULL;

-- Tổng cha khác tổng con
SELECT d.ma_don, d.tong_tien, SUM(c.so_luong * c.don_gia)
FROM don_hang d JOIN chi_tiet_don c ON c.don_id = d.id
GROUP BY d.id
HAVING d.tong_tien <> SUM(c.so_luong * c.don_gia);
```

### Năm bẫy SQL

| Bẫy | Cách tránh |
|---|---|
| `= NULL` luôn ra 0 dòng | Dùng `IS NULL` |
| Phép tính có `NULL` ra `NULL`, dòng bị bỏ qua âm thầm | `COALESCE(cot, 0)` |
| `COUNT(cot)` bỏ qua dòng `NULL` | Muốn đếm mọi dòng thì `COUNT(*)` |
| `DISTINCT` không tìm ra trùng | `GROUP BY … HAVING COUNT(*) > 1` |
| JOIN với bảng chi tiết làm nhân dòng, cộng trùng tiền | Kiểm số dòng trước/sau JOIN; `COUNT(DISTINCT id)` |

### An toàn

- Chỉ chạy `SELECT` trên database dùng chung. Xin tài khoản chỉ đọc.
- Nếu **bắt buộc** phải sửa dữ liệu test: chạy `SELECT` với **đúng điều kiện WHERE** trước, đếm số dòng, rồi mới đổi `SELECT *` thành `UPDATE … SET …`.
- Không bao giờ chạy `UPDATE` hoặc `DELETE` không có `WHERE`.

## Postman

| Việc | Cách làm |
|---|---|
| Lấy request từ trình duyệt | F12 → Network → chuột phải → Copy → **Copy as cURL (bash)** → Postman → Import |
| Đổi môi trường | Biến `{{base_url}}` trong Environment, chọn env ở góc trên phải |
| Dùng lại giá trị giữa các request | `pm.collectionVariables.set("ten", giaTri)` / `{{ten}}` |
| Kiểm status | `pm.test("…", () => pm.response.to.have.status(200));` |
| Kiểm một trường | `pm.expect(pm.response.json().name).to.eql("Mun");` |
| Chấp nhận nhiều mã | `pm.expect(pm.response.code).to.be.oneOf([400, 422]);` |
| Chạy theo file dữ liệu | Run collection → Data → chọn CSV; đọc cột bằng `{{ten_cot}}` hoặc `pm.iterationData.get("ten_cot")` |
| Chắc test biết đỏ | Cố tình sửa giá trị mong đợi cho sai, chạy lại, thấy đỏ là được |

> ⚠️ `console.log` trong `pm.test` **không** làm test đỏ. Phải có `pm.expect` hoặc `pm.response.to…`.

## Checklist ba lớp — trước khi gửi bug

1. **Màn hình** hiện gì? Chụp lại.
2. **API** trả gì? Mở F12 → Network, tìm request, lưu request + response.
3. **Database** lưu gì? Chạy SELECT, chép câu SQL + kết quả.
4. So từng cặp: màn hình ↔ API, API ↔ database. Lệch ở đâu → bug ở đó.
5. Bug report có đủ: tiêu đề nói kết quả sai · bước tái hiện · bằng chứng từng lớp · lớp lỗi kèm lý do · không lộ token/mật khẩu.

## Dữ liệu mẫu của series

| File | Domain | Dùng ở |
|---|---|---|
| [ngan-hang.sql](../du-lieu/ngan-hang.sql) | Ngân hàng | Bài 4, 6 |
| [nhan-su.sql](../du-lieu/nhan-su.sql) | Nhân sự – lương | Bài 5, 6 |
| [giao-van.sql](../du-lieu/giao-van.sql) | Giao vận | Bài 6 |
| [thu-cung.csv](../du-lieu/thu-cung.csv) | Phòng khám thú y | Bài 7 |

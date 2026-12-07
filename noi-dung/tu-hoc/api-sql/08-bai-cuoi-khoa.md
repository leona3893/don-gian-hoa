---
so: 8
title: Bài cuối khoá — kiểm đủ ba lớp và viết bug report có bằng chứng
mota: Luyện đoán bug nằm ở lớp nào qua 7 tình huống, rồi tự săn bug trên một cửa hàng được cài bug sẵn và nộp 3 bug report hoàn chỉnh.
---

Bài này không có kiến thức mới. Nó ghép mọi thứ lại: **màn hình → API → database**, và một bug report mà dev đọc xong sửa được ngay.

## 8.1 Phần A — Bug nằm ở lớp nào?

Mỗi tình huống dưới cho bạn đủ bằng chứng ở ba lớp. Với từng tình huống, trả lời 3 câu: **bug ở lớp nào · báo cho ai · đính kèm bằng chứng gì**.

| # | Màn hình | API (F12 / Postman) | Database (SQL) |
|---|---|---|---|
| 1 | Danh sách sản phẩm có **6 trang** | `total: 58`, `per_page: 9` | 58 sản phẩm |
| 2 | Ngày sinh hiện **02/01/1990** | `"dob": "1990-02-01"` | `1990-02-01` |
| 3 | Đơn vừa đặt **không có** trong "Đơn của tôi" | `GET /orders` **không có** đơn đó | Có đơn, đúng người đặt, trạng thái `NEW` |
| 4 | Báo "Đặt hàng thành công" | `POST /orders` trả **201** kèm mã đơn | **Không có** đơn nào với mã đó |
| 5 | Giá hiện **0 đ** | `"price": null` | `150000` |
| 6 | Gõ `na@vd.com.vn` bị báo "Email không hợp lệ" | Network **không có** request nào được gửi | — |
| 7 | Đổi tên báo "Đã lưu"; tải lại trang thấy **tên cũ** | `PUT` trả 200 kèm tên mới; `GET` lại trả **tên cũ** | Tên cũ |

> ✅ **Làm ngay:** kẻ bảng 4 cột *# · Lớp lỗi · Báo cho · Bằng chứng* và điền cả 7 dòng trước khi mở đáp án.

<details>
<summary>Đáp án</summary>

| # | Lớp lỗi | Vì sao | Bằng chứng nên đính kèm |
|---|---|---|---|
| 1 | **Giao diện** | API đúng: 58 ÷ 9 = 6,4 → phải là **7 trang**. Giao diện làm tròn xuống, trang cuối biến mất | Ảnh phân trang + response có `total`, `per_page` |
| 2 | **Giao diện** | API và DB đều là ngày 1 tháng 2. Giao diện đảo ngày–tháng | Ảnh màn hình + response |
| 3 | **API** | DB có đơn, API không trả → API lọc sai (ví dụ bỏ qua đơn trạng thái `NEW`) | Request/response `GET /orders` + câu SQL và kết quả |
| 4 | **API — nghiêm trọng** | API báo tạo thành công nhưng không lưu. Người dùng tưởng đã đặt, kho không hề biết | Request/response `POST` + câu SQL tìm mã đơn ra 0 dòng |
| 5 | **API**, và cả **giao diện** | DB có giá, API trả `null` → API lấy sai trường. Giao diện biến `null` thành "0 đ" thay vì báo thiếu dữ liệu — một khách thấy "0 đ" có thể bấm mua | Response + SQL. Nên tách 2 bug, mỗi lớp một bug |
| 6 | **Giao diện** | Không có request nào được gửi → giao diện tự chặn, quy tắc kiểm email của giao diện sai với đuôi nhiều phần như `.com.vn` | Ảnh màn hình + ảnh tab Network trống |
| 7 | **API** | `PUT` báo thành công nhưng không lưu; `GET` và DB đều là tên cũ | Cả hai request/response + câu SQL |

Để ý cách suy luận lặp lại ở mọi dòng: **so từng cặp kề nhau** — màn hình với API, API với DB. Cặp nào lệch thì bug nằm ở ranh giới đó. Tình huống 6 đặc biệt: không có request nào nghĩa là bug chưa kịp ra khỏi trình duyệt.
</details>

## 8.2 Mẫu bug report đầy đủ

```
Tiêu đề: [Đơn hàng] Đặt hàng báo thành công nhưng đơn không được lưu
         khi thanh toán bằng ví

Môi trường: staging — Chrome 131 — 07/12/2026 — tài khoản test01@vd.com

Các bước:
1. Đăng nhập, thêm 1 sản phẩm vào giỏ.
2. Thanh toán, chọn "Ví điện tử", bấm Đặt hàng.

Kết quả thực tế:
- Màn hình: "Đặt hàng thành công — mã DH-88213".
- API: POST /orders → 201, body trả "order_id": "DH-88213" (đính kèm).
- Database: SELECT * FROM don_hang WHERE ma_don = 'DH-88213'; → 0 dòng.

Kết quả mong đợi: đơn DH-88213 được lưu với trạng thái chờ xử lý.

Lớp lỗi: API (trả thành công nhưng không ghi vào database).
Mức độ: Nghiêm trọng — khách tưởng đã đặt hàng.
Tần suất: 3/3 lần với ví điện tử; thanh toán thẻ thì đơn được lưu bình thường.
```

Những điểm làm bug report này đáng tin:

1. **Tiêu đề nói kết quả sai + ở đâu + khi nào**, không đoán nguyên nhân kỹ thuật.
2. **Bằng chứng ở cả 3 lớp**, mỗi lớp một dòng.
3. **Câu SQL chép nguyên văn** — dev chạy lại được ngay.
4. **Tần suất và điều kiện**: "3/3 lần với ví, thẻ thì không" thu hẹp chỗ dev phải tìm.
5. Không có token, mật khẩu hay dữ liệu cá nhân thật của khách.

## 8.3 Phần B — Tự săn bug trên cửa hàng có cài bug

[with-bugs.practicesoftwaretesting.com](https://with-bugs.practicesoftwaretesting.com) là bản **cố tình cài bug** của cửa hàng bạn đã gặp ở Bài 1. Bài này **không có đáp án** — giống dự án thật.

> ✅ **Làm ngay — 60 phút:**
>
> 1. Giữ F12 → Network → Fetch/XHR mở suốt buổi.
> 2. Đi các khu vực dưới đây. Ở mỗi khu, so **màn hình với response**, và thử dữ liệu sai bằng Postman (Copy as cURL như Bài 2):
>
> | Khu vực | Gợi ý chỗ nhìn |
> |---|---|
> | Danh sách, phân trang | Số trang có khớp `total` và `per_page`? Trang cuối có đủ sản phẩm? |
> | Tìm kiếm, lọc, sắp xếp | Kết quả có đúng điều kiện? Sắp xếp theo giá có đúng thứ tự trong response? |
> | Chi tiết sản phẩm | Tên, giá, còn hàng — màn hình có khớp response? |
> | Giỏ hàng | Số lượng 0, âm, rất lớn. Tổng tiền có bằng tổng từng dòng? |
> | Đăng ký, đăng nhập | Thiếu trường, email sai định dạng, mật khẩu yếu. Thông báo lỗi có khớp response? |
>
> 3. Chọn **3 bug** bạn thấy rõ nhất, viết bug report theo mẫu 8.2. Mỗi bug ghi rõ lớp lỗi và **vì sao bạn kết luận vậy**.
>
> Phần database bỏ trống được — site công khai không cho bạn truy cập database của họ. Ở dự án thật, đây là chỗ bạn thêm câu SQL.

Muốn luyện **đủ cả ba lớp, kể cả database**? Làm tiếp ở [Tiệm Tập Sự](../../../thuc-hanh/) — cửa hàng tập sự có công cụ SQL mở sẵn, 23 nhiệm vụ và đáp án.

## 8.4 Tự chấm

Đọc lại 3 bug report của bạn, mỗi câu "có" được 1 điểm:

| Câu hỏi | Có / Không |
|---|---|
| Tiêu đề nói kết quả sai, ở đâu, khi nào? | |
| Người khác làm theo các bước có tái hiện được không? | |
| Có request và response (hoặc ảnh tab Network)? | |
| Có ghi lớp lỗi kèm lý do? | |
| Kết quả mong đợi dựa trên quy tắc rõ ràng, không phải cảm tính? | |
| Không lộ token, mật khẩu? | |

**15 điểm trở lên trên 18** — bạn đã viết bug report tốt hơn phần lớn tester mới vào nghề.

## 8.5 Đi tiếp từ đây

- Ôn nhanh mọi thứ: [Phụ lục — tra cứu nhanh](../tra-cuu-nhanh/).
- Muốn để máy tự chạy những gì bạn vừa làm tay: series [Automation cho người không giỏi code](../../automation/).
- Hay nhầm hai thuật ngữ? Xem mục [So sánh](../../../so-sanh/).

## Bạn đã hoàn thành series nếu…

- Nhìn một bug trên màn hình, bạn biết mở F12 và chạy SQL nào để khoanh vùng nó.
- Bug report của bạn có bằng chứng ở từng lớp và ghi rõ lớp lỗi.
- Bạn tự nghĩ được case âm từ quy tắc nghiệp vụ, không cần ai đưa danh sách.

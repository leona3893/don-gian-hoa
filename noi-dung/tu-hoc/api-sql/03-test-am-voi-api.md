---
so: 3
title: Test âm — gửi thứ giao diện không cho gửi
mota: Domain khách sạn — từ quy tắc nghiệp vụ nghĩ ra case sai, gửi thẳng vào API, tìm ít nhất 7 bug thật, và viết bug report có request/response.
---

Bài trước bạn gửi dữ liệu **đúng**. Bài này gửi dữ liệu **sai** — và đây mới là chỗ tester kiếm được bug.

## 3.1 Vì sao phải test âm qua API?

Giao diện thường chặn sẵn: ô ngày trả phòng không cho chọn trước ngày nhận phòng, ô giá chỉ cho gõ số. Nhưng đó là **chặn ở giao diện**. Nếu API phía sau không tự kiểm tra lại, thì:

- một app khác (app mobile, đối tác) gọi API đó vẫn lưu được dữ liệu sai;
- người biết dùng Postman — như bạn bây giờ — gửi thẳng vào là lọt.

**Quy tắc vàng:** mọi điều giao diện chặn, API cũng phải tự chặn lại. Giao diện chặn mà API không chặn → bug API.

## 3.2 Từ quy tắc nghiệp vụ ra test case

Đừng nghĩ case âm một cách ngẫu nhiên. Bắt đầu từ **quy tắc** của nghiệp vụ, rồi với mỗi quy tắc hỏi "nếu vi phạm thì sao?".

Quy tắc của một booking khách sạn:

| Quy tắc | Case vi phạm | Mong đợi |
|---|---|---|
| Ngày trả phòng sau ngày nhận phòng | checkout trước checkin | 400 / 422, không lưu |
| Giá phòng là số lớn hơn 0 | giá âm, giá bằng 0, giá là chữ `"abc"` | 400 / 422 |
| Tên khách bắt buộc | tên rỗng `""` | 400 / 422 |
| Tên là chữ bình thường | `<script>alert(1)</script>`, 1.000 ký tự | 400 / 422, hoặc lưu nhưng **không chạy được** khi hiển thị |
| Thiếu trường bắt buộc | body chỉ có `firstname` | **400** — không phải 500 |
| Chỉ người có quyền mới sửa/xoá | sửa khi không có token, token sai | 401 / 403 |
| Đăng nhập sai | sai mật khẩu | **401** |
| Xoá rồi thì không còn | GET lại sau khi xoá | 404 |

> 💡 Mẹo tổ chức trong Postman: chia Collection thành 3 thư mục **1. Happy path** (dữ liệu đúng) · **2. Negative** (dữ liệu sai) · **3. Security / Logic** (quyền, thứ tự, trùng lặp). Nghĩ ra case nào thì tạo ngay một request **đặt tên đúng case đó**, ví dụ `POST booking — checkout trước checkin`. Collection lúc đó chính là bộ test case chạy được.

## 3.3 Lấy "thẻ ra vào" để được sửa, xoá

Sửa và xoá booking cần token. Lấy token:

- **POST** `https://restful-booker.herokuapp.com/auth`
- Body → raw → JSON:

```json
{ "username": "admin", "password": "password123" }
```

Response trả về `{"token": "…"}`. Khi gửi **PUT**, **PATCH**, **DELETE**, thêm header:

| Key | Value |
|---|---|
| `Cookie` | `token=<chuỗi token vừa lấy>` |

(`admin` / `password123` là tài khoản công khai của site luyện tập, không phải bí mật.)

## 3.4 Săn bug

> ✅ **Làm ngay:** với **mỗi dòng** trong bảng 3.2, tạo một request trong Postman, gửi đi, rồi ghi vào bảng của bạn 4 cột: *Case · Mong đợi · Thực tế (status + response) · Đạt / Bug*.
>
> Gợi ý cho từng case:
>
> - Tạo booking: dùng body ở Bài 2, mỗi lần sửa đúng **một** chỗ để vi phạm đúng một quy tắc.
> - Thiếu trường: body chỉ còn `{ "firstname": "A" }`.
> - Sửa không có token: **PATCH** `/booking/<id>` với body `{ "totalprice": 1 }`, không gửi header Cookie.
> - Đăng nhập sai: **POST** `/auth` với mật khẩu sai.
> - Xoá: **DELETE** `/booking/<id>` có token. Rồi **GET** lại đúng id đó.
>
> Mục tiêu: tìm **ít nhất 7 bug**. Làm xong hết rồi mới mở đáp án.

<details>
<summary>Đáp án (kiểm tra 12/2026)</summary>

| Case | Thực tế | Kết luận |
|---|---|---|
| Checkout trước checkin | **200**, booking được tạo | 🐛 Bug — API không kiểm thứ tự ngày |
| Giá âm `-500` | **200**, lưu `-500` | 🐛 Bug |
| Giá là chữ `"abc"` | **200**, lưu thành `null` — không báo lỗi | 🐛 Bug — âm thầm làm mất dữ liệu, loại bug nguy hiểm nhất |
| Tên rỗng `""` | **200** | 🐛 Bug |
| Tên `<script>…</script>` | **200**, lưu nguyên văn | ⚠️ Cần kiểm tiếp: chỗ nào hiển thị tên này có chạy script không |
| Thiếu trường bắt buộc | **500** Internal Server Error | 🐛 Bug — dữ liệu sai phải trả 400, 500 nghĩa là server bị sập ở chỗ đó |
| Sửa không có token | **403** | ✅ Đạt (chặt chẽ thì nên là 401, nhưng quan trọng là đã chặn) |
| Đăng nhập sai | **200** kèm `{"reason":"Bad credentials"}` | 🐛 Bug — sai thông tin đăng nhập phải là 401. Hệ thống giám sát nhìn 200 sẽ tưởng mọi thứ ổn |
| Xoá thành công | **201 Created** | 🐛 Bug — xoá thì trả 200 hoặc 204, "Created" là sai nghĩa |
| GET sau khi xoá | **404** | ✅ Đạt |

Thêm vài chỗ lạ nếu bạn để ý:

- Tạo booking thành công trả **200**, đúng chuẩn nên là **201 Created**.
- `GET /ping` (kiểm tra server còn sống) trả **201** — cũng sai nghĩa.
- Gửi header `Accept: text/html` thì nhận **418 I'm a Teapot**. Mã này có thật trong chuẩn HTTP, xuất phát từ một trò đùa ngày Cá tháng Tư.

Bạn tìm được ít hơn 7? Xem lại cột "Thực tế": nhiều người bỏ qua case giá `"abc"` vì thấy status 200 — phải đọc **cả response**, thấy `null` mới ra bug.
</details>

## 3.5 Viết bug report có bằng chứng

Bug API mà chỉ ghi "tạo booking bị lỗi" thì dev phải tự mò lại. Ghi đủ những thứ sau là dev tái hiện được trong 1 phút:

```
Tiêu đề: [Booking API] Tạo được booking có ngày trả phòng trước ngày nhận phòng

Môi trường: restful-booker.herokuapp.com — 07/12/2026

Các bước:
1. POST /booking với body:
   { "firstname": "Na", "lastname": "Le", "totalprice": 120, "depositpaid": true,
     "bookingdates": { "checkin": "2026-12-20", "checkout": "2026-12-10" } }

Kết quả thực tế: 200, booking được tạo (bookingid 4021), lưu nguyên ngày sai.
Kết quả mong đợi: 400/422 kèm thông báo "checkout phải sau checkin", không lưu.

Lớp lỗi: API (backend không kiểm tra quy tắc ngày).
Đính kèm: request + response (Postman → Save response, hoặc chụp màn hình).
```

Ba điều làm bug report này tốt:

1. **Tiêu đề nói kết quả sai**, không nói "mong đợi gì" hay đoán nguyên nhân kỹ thuật.
2. **Body request chép nguyên văn** — dev dán vào là chạy.
3. **Ghi rõ lớp lỗi**. Bạn biết lỗi ở API vì đã gửi thẳng vào API, bỏ qua giao diện.

> ✅ **Làm ngay:** viết bug report theo mẫu trên cho 2 bug bạn thấy nghiêm trọng nhất trong bảng.

## Bạn đã qua bài này nếu…

- Từ một quy tắc nghiệp vụ, nghĩ ra được case vi phạm và mong đợi đúng.
- Đọc cả status lẫn response, không dừng ở "200 là đạt".
- Viết được bug report có request, response và lớp lỗi.

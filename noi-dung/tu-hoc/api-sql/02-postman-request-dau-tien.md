---
so: 2
title: Postman — gửi request đầu tiên mà không cần giao diện
mota: Domain đặt phòng khách sạn — xem danh sách, lọc, tạo booking mới, và chép một request từ trình duyệt sang Postman không cần gõ tay.
---

Domain bài này: **đặt phòng khách sạn** — Restful-Booker, một API được làm ra để tester luyện (và cố tình có bug, bài sau sẽ săn).

Địa chỉ gốc: `https://restful-booker.herokuapp.com`

## 2.1 Postman là gì, nói ngắn

Giao diện app giống thực đơn in sẵn: chỉ gọi được món có trong đó, theo đúng cách người thiết kế cho phép. **Postman cho bạn gọi thẳng vào bếp**: muốn gửi gì, gửi thế nào cũng được — kể cả những thứ giao diện chặn không cho gõ. Đó là lý do tester cần nó.

## 2.2 Màn hình Postman — 5 chỗ cần biết

Mở Postman → **New** → **HTTP**. Bạn thấy:

```
[ GET ▾ ] [ https://…………………………………… ]  [ Send ]
 Params | Authorization | Headers | Body | Scripts
──────────────────────────────────────────────────
 Response:  Status 200 OK · 312 ms · 1.2 KB
 { … }
```

| Chỗ | Dùng để |
|---|---|
| Ô method | Chọn GET, POST, PUT, PATCH, DELETE |
| Ô URL | Địa chỉ gọi tới |
| **Params** | Thêm query (`?ten=gia_tri`) dạng bảng, khỏi gõ tay dấu `?` và `&` |
| **Body** | Dữ liệu gửi đi khi tạo/sửa — chọn **raw** → **JSON** |
| Ô Response | Status, thời gian, dữ liệu trả về |

## 2.3 Xem danh sách booking

> ✅ **Làm ngay:**
>
> 1. Method **GET**, URL `https://restful-booker.herokuapp.com/booking` → **Send**.
> 2. Bạn nhận về một danh sách dạng `[{"bookingid": 1}, {"bookingid": 2}, …]` — chỉ có mã, chưa có chi tiết.
> 3. Lấy một mã bất kỳ, gọi **GET** `https://restful-booker.herokuapp.com/booking/1` (thay `1` bằng mã bạn chọn).
> 4. Đọc response: tên khách, tổng tiền, đã đặt cọc chưa, ngày nhận phòng, ngày trả phòng.

### Lọc bằng Params

Quay lại request danh sách. Mở tab **Params**, thêm một dòng: Key `firstname`, Value một tên bạn vừa thấy ở bước 4. URL tự đổi thành `…/booking?firstname=…`. **Send**.

Danh sách ngắn lại, chỉ còn booking của khách tên đó. Màn hình "tìm kiếm đặt phòng" của khách sạn, khi bạn gõ tên rồi bấm Tìm, gửi đúng request như vậy.

> 💡 Dữ liệu của site này **dùng chung với mọi người trên thế giới** và tự làm mới vài phút một lần. Booking bạn vừa xem có thể biến mất hoặc bị người khác sửa. Thấy 404 bất ngờ thì thử mã khác.

## 2.4 Tạo một booking mới

> ✅ **Làm ngay:**
>
> 1. Method **POST**, URL `https://restful-booker.herokuapp.com/booking`.
> 2. Tab **Body** → chọn **raw** → ở danh sách bên phải chọn **JSON**.
> 3. Dán:
>
> ```json
> {
>   "firstname": "Na",
>   "lastname": "Le",
>   "totalprice": 120,
>   "depositpaid": true,
>   "bookingdates": { "checkin": "2026-12-20", "checkout": "2026-12-22" },
>   "additionalneeds": "Breakfast"
> }
> ```
>
> 4. **Send**. Ghi lại `bookingid` trong response.
> 5. Gọi **GET** `/booking/<bookingid vừa ghi>` để chắc nó đã được lưu thật.

Bước 5 là thói quen quan trọng: **tạo xong thì đọc lại**. Response báo "thành công" chưa chắc dữ liệu đã được lưu đúng.

## 2.5 Chép request từ trình duyệt sang Postman — không gõ tay

Ở dự án thật, request thường dài: nhiều header, token, body phức tạp. Gõ lại vừa lâu vừa dễ sai. Cách nhanh:

1. Trên trình duyệt, F12 → Network, làm thao tác cần test.
2. Chuột phải vào request → **Copy** → **Copy as cURL (bash)**.
3. Postman → **Import** (góc trên trái) → dán vào ô → Postman tự tạo request giống hệt.

> ✅ **Làm ngay:** mở [practicesoftwaretesting.com](https://practicesoftwaretesting.com), F12 → Network → Fetch/XHR, tìm kiếm một sản phẩm. Copy as cURL request tìm kiếm, import vào Postman, bấm Send. Đổi từ khoá trong tab Params rồi Send lại.

> ⚠️ Chọn **(bash)**, không chọn **(cmd)**. Bản cmd có ký tự `^` mà Postman không đọc được.
>
> ⚠️ cURL copy từ trình duyệt mang theo cookie và token đăng nhập của bạn. Đừng dán nó vào chỗ người khác đọc được.

## 2.6 Lưu lại để dùng tiếp

Bấm **Save** (Ctrl+S), tạo một **Collection** tên `Khách sạn` và lưu các request vừa làm vào đó. Collection giống một thư mục chứa các request liên quan. Bài 3 và Bài 7 dùng tiếp.

## Bạn đã qua bài này nếu…

- Gửi được GET có Params và POST có body JSON trong Postman.
- Có thói quen tạo xong thì GET lại để kiểm tra.
- Chép được một request từ F12 sang Postman bằng Copy as cURL.

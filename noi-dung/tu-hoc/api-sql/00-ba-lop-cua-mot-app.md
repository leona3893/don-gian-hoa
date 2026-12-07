---
so: 0
title: Ba lớp của một app — và vì sao tester cần nhìn xuyên qua giao diện
mota: Giao diện, API, database là gì, bug nằm ở lớp nào thì báo cho ai, và chuẩn bị đồ nghề cho cả series.
---

## 0.1 Một app có ba lớp

Hãy hình dung một nhà hàng:

| Lớp | Trong nhà hàng | Trong phần mềm | Tester nhìn bằng gì |
|---|---|---|---|
| **Giao diện (UI)** | Thực đơn, đĩa đồ ăn bưng ra bàn | Màn hình, nút bấm, form | Mắt — như bạn đang làm |
| **API** | Người phục vụ nhận order, mang món ra | Các "lời nhắn" app gửi qua lại với server | F12 → Network, Postman |
| **Database** | Kho nguyên liệu, sổ sách | Nơi lưu dữ liệu thật | SQL |

Khi bạn bấm "Đặt hàng", chuyện xảy ra theo thứ tự: giao diện gửi **API** → server xử lý và ghi vào **database** → API trả kết quả → giao diện hiển thị.

Test tay chỉ nhìn được đầu và cuối của chuỗi đó. Series này dạy bạn nhìn **khúc giữa**.

## 0.2 Vì sao phải nhìn khúc giữa?

Vì cùng một triệu chứng trên màn hình có thể do ba nơi khác nhau gây ra:

> Màn hình đơn hàng hiện **5 đơn**, nhưng khách nói họ đặt **6 đơn**.

| Bạn kiểm tra thấy… | Bug nằm ở | Báo cho |
|---|---|---|
| API trả về 6 đơn, màn hình chỉ vẽ 5 | Giao diện (FE) | Dev frontend |
| Database có 6 đơn, API chỉ trả 5 | API (BE) | Dev backend |
| Database chỉ có 5 đơn — đơn thứ 6 chưa từng được lưu | Lúc lưu dữ liệu (BE) hoặc dữ liệu test | Dev backend |

Bug report ghi được dòng "bug nằm ở lớp nào, bằng chứng đây" thì dev sửa ngay, khỏi hỏi lại. Đó là khác biệt lớn nhất giữa một bug report bình thường và một bug report tốt.

## 0.3 Kiểm từ trên xuống

Quy trình bạn sẽ luyện suốt series, gói trong 3 câu hỏi:

1. **Màn hình hiện gì?** — như bạn vẫn làm.
2. **API trả gì?** — mở F12 → Network, xem response (Bài 1–3, 7).
3. **Database lưu gì?** — chạy một câu SQL (Bài 4–6).

So từng cặp: màn hình với API, API với database. Chỗ nào lệch thì bug nằm ngay ranh giới đó.

## 0.4 Đồ nghề — chuẩn bị một lần

| Thứ | Dùng để | Lấy ở đâu |
|---|---|---|
| Chrome hoặc Edge | Xem API bằng F12 | Có sẵn |
| Postman | Gửi API không cần giao diện | Tải app ở postman.com (miễn phí), hoặc dùng bản web |
| sqliteonline.com | Chạy SQL ngay trên trình duyệt, không cài gì | Mở trang, chọn **SQLite** ở cột trái |
| DB Browser for SQLite *(không bắt buộc)* | Chạy SQL offline | sqlitebrowser.org |

Các site luyện tập dùng trong series đều công khai, miễn phí, được làm ra để tester luyện:

| Site | Domain | Dùng ở bài |
|---|---|---|
| practicesoftwaretesting.com | Cửa hàng dụng cụ | 1, 8 |
| restful-booker.herokuapp.com | Đặt phòng khách sạn | 2, 3 |
| petstore.swagger.io | Phòng khám thú y (thú cưng) | 7 |
| Dữ liệu mẫu tải về | Ngân hàng, nhân sự, giao vận | 4, 5, 6 |

> ⚠️ Site luyện tập miễn phí thỉnh thoảng đổi cách chạy hoặc tạm ngừng. Các bài kiểm tra lần cuối: **12/2026**. Nếu một bước không ra như bài viết, đó chưa chắc là lỗi của bạn.

## 0.5 Ba quy tắc an toàn — nhớ trước khi đụng vào API và database

1. **API gửi đi là thật.** Postman tạo đơn thì đơn được tạo thật, xoá là xoá thật. Chỉ luyện trên site luyện tập và môi trường test.
2. **Với database, chỉ đọc.** Ở dự án thật, xin tài khoản chỉ được `SELECT`. Câu `UPDATE` hay `DELETE` quên điều kiện sẽ sửa cả bảng.
3. **Không dán token, mật khẩu vào chỗ người khác đọc được** — bug report, chat nhóm, ảnh chụp màn hình.

> ✅ **Làm ngay:** mở một trang bạn hay dùng (báo, mua sắm…), bấm **F12** → tab **Network** → tải lại trang (F5). Đếm xem có bao nhiêu dòng. Mỗi dòng là một lần trình duyệt "nói chuyện" với server — bạn vừa nhìn thấy khúc giữa lần đầu tiên.

## Bạn đã qua bài này nếu…

- Giải thích được cho đồng nghiệp: "màn hình sai chưa chắc là lỗi giao diện".
- Kể được 3 lớp và công cụ để nhìn từng lớp.
- Đã cài Postman và mở được sqliteonline.com.

---
so: 1
title: Dùng AI vào việc test hằng ngày
mota: Bảy việc AI giúp được, từ đọc ticket tới ghi bug, kèm cách hỏi để AI trả lời đúng ý và mẹo bắt AI tự khai chỗ nó đang đoán.
---

## 1.1 Bảy việc AI giúp được

| Việc | Cách dùng | Phần bạn vẫn phải tự làm |
|---|---|---|
| **Đọc ticket, spec** | Tóm tắt, chỉ ra chỗ mơ hồ, soạn sẵn câu hỏi cho BA | Chọn câu hỏi nào thật sự cần hỏi |
| **Thiết kế testcase** | Từ quy tắc sinh case dương, case âm, case biên, phân vùng tương đương | Đối chiếu xem đã phủ hết quy tắc chưa |
| **Test data** | Sinh dữ liệu mẫu, câu SQL, file CSV để import | Kiểm tra dữ liệu có đúng ràng buộc nghiệp vụ không |
| **Ghi bug** | Viết title, các bước, kết quả bằng tiếng Anh đúng format của team | Tự tái hiện được bug trước khi ghi |
| **Test khám phá** | Hỏi "tính năng này có thể hỏng ở đâu?" để có thêm ý tưởng | Coi đó là gợi ý, không phải danh sách đầy đủ |
| **API, automation** | Viết test cho Postman, script Playwright, đọc log, giải thích thông báo lỗi | **Chạy thật** rồi mới tin |
| **Học nghiệp vụ** | Giải thích thuật ngữ, các luồng nghiệp vụ quen thuộc | Đối chiếu lại với tài liệu của dự án |

Việc đáng giá nhất là dòng đầu tiên. Bug rẻ nhất là bug bắt được **lúc đọc yêu cầu**, trước khi ai viết dòng code nào.

## 1.2 Công thức hỏi: Bối cảnh + Nhiệm vụ + Format + Giả định

Prompt tốt không cần dài, chỉ cần đủ 4 phần:

| Phần | Trả lời câu hỏi | Ví dụ |
|---|---|---|
| **Bối cảnh** | AI cần biết gì về dự án? | Dán nguyên văn quy tắc nghiệp vụ, không kể lại bằng lời |
| **Nhiệm vụ** | Cần nó làm gì? | Viết testcase gồm case dương, âm, biên |
| **Format** | Kết quả trông thế nào? | Bảng `ID · Bước · Kết quả mong đợi` |
| **Giả định** | Nó đang đoán chỗ nào? | "Cuối bài, liệt kê những chỗ bạn phải tự giả định" |

Ví dụ ghép đủ 4 phần:

```
Đây là quy tắc của chức năng duyệt đơn mua:
- Đơn dưới 50 triệu: trưởng phòng duyệt.
- Đơn từ 50 triệu trở lên: giám đốc duyệt.
- Người tạo đơn không được tự duyệt đơn của mình.

Hãy viết testcase cho chức năng này, gồm case dương, case âm và case biên.
Xuất dạng bảng: ID | Bước | Kết quả mong đợi.

Cuối bài, liệt kê những chỗ bạn phải tự giả định vì quy tắc không nói rõ.
```

## 1.3 Mẹo quan trọng nhất: bắt AI khai giả định

Dòng cuối của ví dụ trên là mẹo đáng nhớ nhất của cả series.

Với quy tắc ở trên, AI thường khai ra những giả định kiểu:

- "Tôi giả định **đúng 50 triệu** thì giám đốc duyệt." Quy tắc ghi "từ 50 triệu trở lên" nên trường hợp này rõ. Nhưng nếu quy tắc ghi "trên 50 triệu" thì đúng 50 triệu thuộc ai?
- "Tôi giả định số tiền tính **sau thuế**." Quy tắc không nói trước thuế hay sau thuế.
- "Tôi giả định **giám đốc tạo đơn** thì không có ai duyệt được." Quy tắc không nói ai duyệt thay.

Mỗi giả định là **một câu hỏi bạn nên mang đi hỏi BA**. AI vừa làm hộ bạn phần review yêu cầu, thứ mà nhiều tester bỏ qua.

## 1.4 Kiểm lại kết quả, đừng chép nguyên

Trước khi dùng testcase AI viết, kiểm 3 điều:

1. **Phủ đủ chưa:** mỗi quy tắc có ít nhất một case dương và một case âm chưa?
2. **Có bịa không:** có case nào dựa trên quy tắc không có trong tài liệu bạn đưa không?
3. **Kết quả mong đợi có đúng không:** chỗ này AI hay sai nhất vì nó phải đoán hệ thống phản ứng thế nào.

## 1.5 Không dán gì vào AI

| Không dán | Thay bằng |
|---|---|
| Dữ liệu thật của khách hàng (tên, số điện thoại, số tài khoản) | Dữ liệu giả cùng định dạng |
| Mật khẩu, token, API key | `<TOKEN>` |
| Tài liệu được đánh dấu mật | Tóm tắt phần quy tắc cần dùng, bỏ phần nhạy cảm |
| Log có chứa dữ liệu cá nhân | Log đã xoá các trường đó |

> ✅ **Làm ngay:** mở trang [Thực hành](../../../thuc-hanh/), chép phần **Quy tắc nghiệp vụ** của Tiệm Tập Sự, rồi dùng công thức ở mục 1.2 để nhờ AI viết testcase. Sau đó:
>
> 1. Đếm xem AI khai ra bao nhiêu giả định.
> 2. Tìm ít nhất **một** testcase có kết quả mong đợi sai, hoặc dựa trên quy tắc không có trong tài liệu.
> 3. Chạy thử 3 testcase trên Tiệm Tập Sự xem kết quả thật có khớp không.

## Bạn đã qua bài này nếu…

- Viết được prompt đủ 4 phần mà không cần nhìn lại bài.
- Biến được các giả định AI khai ra thành câu hỏi cho BA.
- Đã bắt được ít nhất một chỗ AI viết sai trong testcase.

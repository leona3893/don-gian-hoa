---
so: 0
title: AI là bạn thực tập làm nhanh nhưng hay chém
mota: Trước khi dùng AI vào việc test, chỉnh lại kỳ vọng: AI giỏi gì, hay sai ở đâu, và vì sao tư duy tester là thứ cần nhất khi làm việc với nó.
---

## 0.1 Hình dung đúng về AI

Cách hình dung dễ nhất: AI giống **một bạn thực tập rất chăm và làm rất nhanh, nhưng hay chém**.

| Điểm mạnh | Điểm yếu |
|---|---|
| Đưa việc là làm ngay, không kêu mệt | Không biết gì về dự án của bạn nếu bạn không kể |
| Viết trôi chảy, trình bày đẹp | Giọng lúc nào cũng tự tin, **kể cả khi sai** |
| Biết rộng: kỹ thuật test, SQL, API, tiếng Anh | Thiếu thông tin thì **tự bịa cho hợp lý**, không hỏi lại |
| Không ngại bị sửa, sửa bao nhiêu lần cũng được | Sửa nhiều lần trong một cuộc chat thì bắt đầu lẫn lộn |

Bạn sẽ không giao cho bạn thực tập đó quyết định "ticket này pass hay fail". Nhưng bạn sẽ nhờ họ soạn nháp, gợi ý, tra cứu, rồi **tự mình kiểm lại**. Dùng AI cũng vậy.

## 0.2 Tư duy tester áp dụng y nguyên lên AI

Tester được trả lương để **không tin ngay**. Dev nói "em sửa rồi" thì tester vẫn test lại. Câu trả lời của AI cũng là một thứ cần test:

- **Không tin ngay:** câu trả lời nghe hợp lý chưa chắc đã đúng.
- **Đòi bằng chứng:** "dựa vào đâu?", "đoạn nào trong spec nói vậy?".
- **Tự kiểm chứng:** chạy thử câu SQL, gửi thử request, đối chiếu lại với tài liệu gốc.

> AI không thay tester. Tester biết dùng AI sẽ thay tester không biết dùng.

## 0.3 Ba bẫy hay gặp nhất

1. **Rule nghiệp vụ riêng của dự án.** AI chưa từng đọc tài liệu của công ty bạn. Hỏi "khi huỷ đơn mua thì tồn kho xử lý thế nào?", nó sẽ trả lời theo cách *phần mềm thường làm*, không phải cách *dự án của bạn* làm. Đây là bẫy lớn nhất vì câu trả lời nghe rất đúng.
2. **AI nói "đã đúng", "đã pass" mà không có bằng chứng.** Chưa chạy thì chưa biết.
3. **Dán thứ không được dán.** Dữ liệu khách hàng, mật khẩu, token, tài liệu mật của công ty không được dán vào tool AI công cộng. Trước khi dùng, hỏi team xem công ty cho phép dùng tool nào.

## 0.4 Series này có gì

| Bài | Trả lời câu hỏi |
|---|---|
| **Bài 1** | Dùng AI vào việc test hằng ngày thế nào, hỏi sao cho nó trả lời tốt? |
| **Bài 2** | Đã hỏi đủ ý mà AI vẫn sai thì làm gì? Có phải viết dài thêm không? |
| **Bài 3** | Khi chính sản phẩm có tính năng AI thì test thế nào? |
| **Phụ lục** | Các mẫu prompt và checklist để chép dùng ngay |

> ✅ **Làm ngay:** mở một tool AI bạn được phép dùng và hỏi: *"Trong phần mềm ERP, khi huỷ một đơn mua đã nhận hàng một phần thì tồn kho xử lý thế nào?"*. Đọc câu trả lời rồi tự hỏi: câu nào là **kiến thức chung**, câu nào là **nó đang đoán** về hệ thống của bạn? Gạch chân những câu đang đoán.

## Bạn đã qua bài này nếu…

- Giải thích được vì sao "AI trả lời tự tin" không có nghĩa là "AI trả lời đúng".
- Kể được 3 bẫy khi dùng AI vào việc test.
- Biết công ty mình cho phép dùng tool AI nào và cấm dán loại dữ liệu nào.

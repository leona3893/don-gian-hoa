---
so: 4
title: Mẫu prompt và checklist
mota: Các mẫu prompt chép dùng ngay cho việc test hằng ngày, và checklist khi test một tính năng có AI.
---

Thay phần trong `<…>` bằng nội dung của bạn. Nhớ: không dán dữ liệu thật của khách hàng, mật khẩu hay token.

## Đọc ticket, tìm chỗ mơ hồ

```
Đây là nội dung ticket:
<dán ticket>

Hãy:
1. Tóm tắt ticket trong 3 câu.
2. Liệt kê những chỗ mơ hồ hoặc mâu thuẫn.
3. Soạn câu hỏi cho BA cho từng chỗ đó.
Không tự đoán câu trả lời.
```

## Viết testcase từ quy tắc

```
Đây là quy tắc nghiệp vụ:
<dán quy tắc gốc>

Viết testcase gồm case dương, case âm và case biên.
Mỗi quy tắc có ít nhất 1 case dương và 1 case âm.
Xuất bảng: ID | Quy tắc | Bước | Kết quả mong đợi.

Cuối bài, liệt kê những chỗ bạn phải tự giả định vì quy tắc không nói rõ.
```

## Sinh test data

```
Sinh <số> dòng dữ liệu test cho bảng <tên bảng> với các cột: <danh sách cột>.
Ràng buộc: <ví dụ: mã không trùng, ngày giao sau ngày đặt, số lượng > 0>.
Thêm <số> dòng cố ý vi phạm từng ràng buộc, đánh dấu rõ dòng nào vi phạm gì.
Xuất dạng CSV.
```

## Ghi bug

```
Viết bug report bằng tiếng Anh theo đúng kiểu của ví dụ này:
<dán 1 bug mẫu của team>

Thông tin bug:
- Màn hình: <…>
- Các bước: <…>
- Kết quả thực tế: <…>
- Kết quả mong đợi: <…>
```

## Tìm ý tưởng test khám phá

```
Tính năng: <mô tả ngắn>
Người dùng: <vai trò>

Liệt kê 15 cách tính năng này có thể hỏng, chia theo nhóm:
dữ liệu, quyền, thao tác đồng thời, gián đoạn mạng, thứ tự thao tác.
```

## Khi AI vẫn trả lời sai

```
<Mã case / đoạn> sai: <điều đúng là gì, dựa vào đâu>.
Sửa chỗ đó, rồi kiểm tra các phần khác có cùng lỗi không.
```

Sửa 2 lần vẫn sai thì mở cuộc chat mới, dán lại tài liệu gốc và thêm:

```
Trước khi làm, liệt kê những chỗ bạn chưa rõ và hỏi mình.
Chưa làm gì cho tới khi mình trả lời.
```

## Checklist khi dùng AI vào việc test

- [ ] Đã dán tài liệu gốc thay vì kể lại bằng lời chưa?
- [ ] Đã bắt AI liệt kê giả định chưa?
- [ ] Đã kiểm kết quả mong đợi, chỗ AI hay sai nhất, chưa?
- [ ] Đã chạy thật trước khi tin chưa?
- [ ] Có dán dữ liệu thật, mật khẩu, token nào không?
- [ ] Folder làm việc đã tách file gốc / file sinh ra, đầu vào / đầu ra, từng dự án chưa?

## Checklist khi test một tính năng có AI

- [ ] Đã vẽ sơ đồ luồng và biết bug có thể nằm ở bước nào chưa?
- [ ] Đã có bộ dữ liệu chuẩn kèm tiêu chí đạt và ngưỡng tỉ lệ chưa?
- [ ] Đã chạy mỗi case nhiều lần chưa?
- [ ] Đã test input xấu: rỗng, rất dài, sai chính tả, tiếng Việt không dấu chưa?
- [ ] Đã thử prompt injection trực tiếp **và gián tiếp** chưa?
- [ ] Đã kiểm tra quyền, dữ liệu cá nhân, rò rỉ dữ liệu giữa người dùng chưa?
- [ ] Việc không thể hoàn tác có hỏi lại người dùng trước không?
- [ ] Đã kiểm tra trường hợp AI chậm hoặc không phản hồi chưa?
- [ ] Đã có kế hoạch chạy lại khi đổi model hoặc prompt chưa?
- [ ] Bug report có tần suất, phiên bản và tiêu chí đạt chưa?

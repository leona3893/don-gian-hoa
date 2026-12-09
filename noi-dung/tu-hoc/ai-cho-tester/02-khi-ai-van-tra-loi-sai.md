---
so: 2
title: Hỏi đủ ý mà AI vẫn sai thì làm gì?
mota: Vì sao viết prompt dài hơn thường không giúp gì, cách đoán AI sai vì đâu, quy tắc "sửa tối đa 2 lần", và cách sắp xếp file, folder để AI tìm đúng chỗ.
---

Bạn đã viết prompt đủ 4 phần như Bài 1, vậy mà AI vẫn trả lời sai. Phản xạ tự nhiên là viết lại, dài hơn, chi tiết hơn, rồi gửi tiếp trong cùng cuộc chat.

Phần lớn trường hợp, cách đó **không giúp gì**. AI sai thường không phải vì prompt thiếu chữ mà vì **thiếu đúng thông tin nó cần**. Viết dài thêm mà vẫn không có thông tin đó thì kết quả không khá hơn, có khi còn tệ hơn.

## 2.1 Đoán xem AI sai vì đâu

Giống như khi gặp bug, trước khi sửa phải biết nguyên nhân:

| Nguyên nhân | Dấu hiệu | Cách xử lý |
|---|---|---|
| **Thiếu kiến thức riêng** (quy tắc dự án, dữ liệu thật) | Trả lời nghe hợp lý nhưng sai nghiệp vụ | Đưa **tài liệu gốc**, đừng mô tả lại bằng lời |
| **Yêu cầu mơ hồ** | Làm đúng chữ nhưng sai ý | Bảo nó **hỏi lại trước khi làm** |
| **Việc quá to** | Nửa đầu làm kỹ, nửa sau hời hợt hoặc bỏ sót | **Chia nhỏ**, làm từng phần |
| **Cuộc chat đã quá dài** | Đã sửa rồi mà nó vẫn quay lại ý sai cũ | **Mở cuộc chat mới** |
| **Vượt khả năng của AI** | Sửa kiểu gì cũng sai đúng một chỗ | Tự làm phần đó, hoặc đổi cách tiếp cận |

## 2.2 Chỉ đúng chỗ sai, đừng viết lại cả yêu cầu

Không nên:

```
Viết lại testcase cho chức năng duyệt đơn mua. Nhớ là phải đúng quy tắc,
có case dương, case âm, case biên, xuất bảng ID | Bước | Kết quả mong đợi,
và lưu ý kết quả mong đợi phải chính xác...
```

Nên:

```
TC03 sai: người tạo đơn bấm Duyệt thì hệ thống ẩn nút Duyệt,
không phải hiện thông báo lỗi. Sửa TC03, rồi kiểm tra các case khác
có cùng lỗi không.
```

Câu thứ hai ngắn hơn nhưng có **thông tin mới** mà AI chưa có. Câu thứ nhất dài hơn nhưng chỉ lặp lại những gì AI đã biết.

Giống như dev hiểu sai ticket: tester không viết lại cả ticket dài hơn, tester chỉ đúng chỗ dev hiểu sai.

## 2.3 Đưa ví dụ thay vì giải thích

Muốn AI viết bug title đúng format của team, 10 dòng giải thích format không bằng **một ví dụ mẫu**:

```
Viết title bug theo đúng kiểu của ví dụ này:
[Import] Duplicate import notification appears in the notification bell
when going Back and Next again at the Validate step
```

AI bắt chước ví dụ tốt hơn nhiều so với làm theo mô tả.

## 2.4 Bắt AI hỏi lại trước khi làm

Với yêu cầu có thể hiểu nhiều cách, thêm một câu:

```
Trước khi viết, hãy liệt kê những chỗ bạn chưa rõ và hỏi mình.
Chưa viết gì cho tới khi mình trả lời.
```

Câu trả lời sai thường bắt nguồn từ một giả định ngầm. Cho AI hỏi trước thì bạn sửa được giả định đó **trước khi** nó viết cả trang dựa trên giả định sai.

## 2.5 Quy tắc "sửa tối đa 2 lần"

Sửa 2 lần mà vẫn sai thì **dừng lại, mở cuộc chat mới**, với một prompt đã rút kinh nghiệm từ 2 lần sai trước.

Vì sao? Trong cuộc chat cũ, những câu trả lời sai **vẫn nằm trong lịch sử**, và AI vẫn đọc chúng mỗi lần trả lời. Cuộc chat càng dài:

- AI càng dễ bám vào ý sai đã nói trước đó;
- những chỉ dẫn quan trọng ở đầu cuộc chat càng dễ bị "chìm".

Mở cuộc chat mới giống như dọn sạch bàn trước khi làm lại: AI chỉ thấy prompt đúng, không còn thấy những lần sai.

## 2.6 Thông tin hay phải gõ lại thì lưu thành file

Nếu lần nào cũng phải giải thích lại quy tắc nghiệp vụ, format bug, bối cảnh dự án, đó là dấu hiệu nên **viết chúng ra một lần**:

| Thứ hay phải gõ lại | Lưu thành |
|---|---|
| Quy tắc nghiệp vụ của dự án | Một file danh sách quy tắc, mỗi quy tắc có mã riêng |
| Format bug, format testcase | Một file mẫu kèm 1–2 ví dụ |
| Bối cảnh dự án (module, vai trò người dùng, thuật ngữ) | Một file giới thiệu ngắn |

Nhiều tool AI cho phép gắn sẵn file hướng dẫn vào mọi cuộc chat (tên gọi tuỳ tool: project, custom instructions, file hướng dẫn…). Không có tính năng đó thì giữ file trên máy, cần thì dán vào.

Lợi ích lớn hơn bạn nghĩ: **cả team dùng chung một bộ file thì AI trả lời giống nhau cho mọi người**, và khi quy tắc đổi chỉ cần sửa một chỗ.

> Thứ làm AI trả lời tốt không phải prompt hay, mà là **kiến thức của team được ghi lại thành văn bản**.

## 2.7 Sắp xếp folder sao cho AI tìm đúng

Khi dùng AI làm việc trực tiếp trên folder của bạn (ví dụ Claude Code), AI không nhớ gì từ lần trước. Mỗi lần làm việc, nó phải tự dò: nhìn tên folder, tên file để đoán cái gì nằm ở đâu. Cấu trúc rõ thì nó đoán đúng ngay. Cấu trúc lộn xộn thì nó đọc nhầm file, sửa nhầm chỗ, hoặc tạo thêm file sai chỗ.

Folder không cần nhiều. Nhìn vào folder, AI phải trả lời được ba câu: **đọc ở đâu, ghi ở đâu, không được động vào đâu.**

**Năm nguyên tắc:**

1. **Tách file gốc khỏi file sinh ra.** Ví dụ ở chính site này: bài viết gốc là file Markdown trong `noi-dung/`, còn trang HTML là file sinh ra mỗi lần build. Sửa thẳng vào HTML thì lần build sau sẽ bị ghi đè. Hai loại file nằm ở hai folder khác nhau nên AI biết phải sửa ở đâu.
2. **Tách đầu vào khỏi đầu ra.** Spec, ticket, file khách hàng gửi là thứ **chỉ đọc**. Những gì AI làm ra (testcase, bug nháp, báo cáo) để ở folder khác. AI không vô tình sửa tài liệu gốc, và bạn biết file nào do AI viết.
3. **Mỗi dự án một chỗ riêng.** Làm nhiều dự án thì quy tắc của dự án này không được nằm lẫn sang dự án kia. Nếu không, AI có thể lấy quy tắc dự án A để trả lời câu hỏi về dự án B.
4. **Mỗi loại thông tin chỉ có một chỗ.** Quy tắc nghiệp vụ chỉ nằm ở một file. Có cả `quy-tac.md`, `quy-tac-moi.md`, `quy-tac-final-v2.md` thì AI không biết bản nào đúng.
5. **Folder quan trọng có một file giải thích.** Một file ngắn ghi folder này chứa gì, sửa ở đâu, không được động vào đâu. Claude Code tự đọc file `CLAUDE.md` trong folder nó đang làm việc; các tool khác thì bạn dán file đó vào.

**Ví dụ một folder làm việc của tester:**

```
qa/
├── CLAUDE.md              ← quy tắc chung: ngôn ngữ, format bug, việc cấm làm
├── du-an-a/
│   ├── CLAUDE.md          ← bối cảnh riêng của dự án này
│   ├── quy-tac/           ← quy tắc nghiệp vụ, nguồn chuẩn duy nhất
│   ├── tai-lieu/          ← spec, tài liệu gốc (chỉ đọc)
│   ├── ticket/
│   │   └── TICKET-123/    ← ghi chú, bằng chứng, ảnh chụp của từng ticket
│   ├── testcase/          ← file testcase
│   └── nhap/              ← bug, comment AI soạn, chờ bạn duyệt
├── du-an-b/               ← cùng cấu trúc với du-an-a
└── mau/                   ← mẫu bug, testcase, comment dùng chung
```

**Những thứ làm AI dễ sai:**

| Không nên | Vì sao |
|---|---|
| Folder lồng quá sâu, mỗi folder chỉ có một file | AI tốn công dò mà không được gì thêm |
| Nhiều bản copy `v1`, `final`, `final2` | Không biết bản nào đúng |
| Tên chung chung như `new`, `test`, `abc` | Nhìn tên không đoán được nội dung |
| File chứa mật khẩu, token nằm lẫn trong folder làm việc | AI có thể đọc rồi đưa vào kết quả |
| Mỗi lúc đặt tên một kiểu | AI không suy ra được quy ước |

## 2.8 Cho AI kiểm chứng thay vì đoán

Nếu tool cho phép, bảo AI **chạy thật** thay vì trả lời theo trí nhớ: chạy câu SQL, gọi API, đọc file. Có kết quả thật thì AI bớt phải đoán. Không có thì bạn tự chạy rồi dán kết quả vào cho nó.

> ✅ **Làm ngay:** lấy lại cuộc chat ở Bài 1. Chọn một testcase AI viết sai và thử 2 cách:
>
> 1. **Cách A:** viết lại toàn bộ yêu cầu, dài hơn, gửi tiếp trong cuộc chat cũ.
> 2. **Cách B:** mở cuộc chat mới, dán quy tắc gốc, thêm **một câu** nói đúng chỗ sai lần trước, và thêm câu "liệt kê chỗ chưa rõ và hỏi mình trước".
>
> So sánh kết quả. Cách nào ra đúng nhanh hơn?

## Bạn đã qua bài này nếu…

- Gặp câu trả lời sai, việc đầu tiên bạn làm là hỏi "AI đang thiếu thông tin gì?", không phải viết dài thêm.
- Áp dụng được quy tắc "sửa tối đa 2 lần".
- Có ít nhất một file (quy tắc, mẫu bug hoặc bối cảnh dự án) để dán vào AI thay vì gõ lại mỗi lần.
- Nhìn folder làm việc của mình, trả lời được: AI đọc ở đâu, ghi ở đâu, không được động vào đâu.

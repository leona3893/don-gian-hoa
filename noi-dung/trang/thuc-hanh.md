---
title: Thực hành — Tiệm Tập Sự
mota: Một cửa hàng online giả có đủ giao diện, API và database để bạn tự test cả ba lớp — hơn 20 bug được cài sẵn, có quy tắc nghiệp vụ và đáp án để tự đối chiếu.
---

**Tiệm Tập Sự** là một cửa hàng online nhỏ được dựng ra **chỉ để test**. Khác các trang luyện tập khác, ở đây bạn được nhìn **cả ba lớp**:

| Lớp | Mở ở đâu |
|---|---|
| Giao diện | [Cửa hàng](cua-hang/) |
| API | F12 → tab **Network** khi dùng cửa hàng, hoặc Postman (xem cách chạy bên dưới) |
| Database | [Công cụ SQL](sql/) — xem và truy vấn mọi bảng, như DBeaver ở dự án thật |

Dữ liệu là bịa, và có **hơn 20 bug cài sẵn** — ở giao diện, ở API và trong chính dữ liệu. Nhiệm vụ của bạn là tìm ra chúng, chỉ đúng bug nằm ở lớp nào, và viết bug report có bằng chứng.

## Bắt đầu trong 2 phút

> ✅ **Làm ngay:**
>
> 1. Mở [Cửa hàng](cua-hang/), đăng nhập bằng `an@vd.com` / **123456**.
> 2. Bấm **F12** → tab **Network** → chọn **Fetch/XHR**. Bấm qua vài trang trong cửa hàng — mỗi dòng hiện ra là một lần gọi API.
> 3. Mở [Công cụ SQL](sql/) ở một tab khác, chạy `SELECT * FROM don_hang;`.
>
> Ba tab đó — màn hình, Network, SQL — là toàn bộ đồ nghề của bạn.

Lỡ tay làm hỏng dữ liệu? Bấm **Khôi phục dữ liệu gốc** ở thanh trên cùng.

## Hai cách chạy

**Cách 1 — ngay trên web (không cài gì).** Mở link là dùng. Database nằm trong trình duyệt của bạn: bạn sửa gì chỉ mình bạn thấy, tải lại trang không mất. Hạn chế: **Postman không gọi được** bản này. Thay vào đó, ở tab cửa hàng mở F12 → **Console** và gọi API bằng `goiApi`:

```js
await goiApi('GET', 'gio-hang')
await goiApi('POST', 'gio-hang', { san_pham_id: 2, so_luong: -2 })
```

`goiApi` tự gắn token của người đang đăng nhập, in ra status và response. Request vẫn hiện trong tab Network như bình thường.

**Cách 2 — chạy trên máy bằng Node (để dùng Postman).** Cùng cửa hàng, cùng dữ liệu, cùng bug — nhưng là một server thật:

1. Cài [Node.js](https://nodejs.org) bản LTS (chỉ cần một lần).
2. Tải [mã nguồn dạng ZIP](https://github.com/leona3893/don-gian-hoa/archive/refs/heads/main.zip), giải nén.
3. Mở terminal **trong thư mục vừa giải nén**, chạy:

   ```
   node thuc-hanh/may-chu.js
   ```

4. Mở `http://localhost:3000/thuc-hanh/` — mọi thứ giống bản web.
5. Trong Postman, đặt biến `base_url` = `http://localhost:3000/thuc-hanh/api`.

Cửa sổ terminal đó chính là **log của server** — mỗi request in ra một dòng kèm status code. Tắt bằng Ctrl+C.

## Bản đồ dữ liệu

| Bảng | Có gì |
|---|---|
| `khach_hang` | id, ho_ten, email, mat_khau, sdt, ngay_tao |
| `phien` | token, khach_id, tao_luc — mỗi lần đăng nhập thêm một dòng |
| `san_pham` | id, ten, danh_muc, gia, ton_kho, dang_ban (1 = đang bán, 0 = ngừng bán) |
| `gio_hang` | id, khach_id, san_pham_id, so_luong |
| `ma_giam_gia` | ma, phan_tram, het_han, con_lai (số lượt còn lại) |
| `don_hang` | id, ma_don, khach_id, trang_thai, tam_tinh, giam_gia, tong_tien, ma_giam_gia, ngay_tao |
| `chi_tiet_don` | id, don_id, san_pham_id, so_luong, don_gia |

Trạng thái đơn: `CHO_XAC_NHAN` → `DANG_GIAO` → `DA_GIAO`, hoặc `DA_HUY`.

Tài khoản có sẵn: `an@vd.com`, `binh@vd.com`, `chi@vd.com` — mật khẩu đều là **123456**. Mã giảm giá: **GIAM10**, **TET2026**, **HETLUOT**.

## Danh sách API

Mọi đường dẫn tính từ `.../thuc-hanh/api/`. Cột 🔒 là API cần header `Authorization: Bearer <token>` — token lấy từ response của đăng nhập.

| Method | Đường dẫn | 🔒 | Body mẫu / ghi chú |
|---|---|---|---|
| POST | `dang-nhap` | | `{"email": "an@vd.com", "mat_khau": "123456"}` |
| POST | `dang-ky` | | `{"ho_ten": "...", "email": "...", "mat_khau": "..."}` |
| GET | `toi` | 🔒 | Thông tin tài khoản |
| PUT | `toi` | 🔒 | `{"ho_ten": "...", "sdt": "..."}` |
| GET | `danh-muc` | | |
| GET | `san-pham` | | Tham số: `q`, `danh_muc`, `sap_xep` (`gia_tang`, `gia_giam`), `trang` |
| GET | `san-pham/{id}` | | |
| GET | `gio-hang` | 🔒 | |
| POST | `gio-hang` | 🔒 | `{"san_pham_id": 2, "so_luong": 1}` |
| PATCH | `gio-hang/{id}` | 🔒 | `{"so_luong": 3}` — `id` là id của dòng trong giỏ |
| DELETE | `gio-hang/{id}` | 🔒 | |
| POST | `don-hang` | 🔒 | `{"ma_giam_gia": "GIAM10"}` hoặc `{}` — đặt toàn bộ giỏ |
| GET | `don-hang` | 🔒 | Đơn của tôi |
| GET | `don-hang/{ma_don}` | 🔒 | Ví dụ `don-hang/DH-1001` |
| POST | `don-hang/{ma_don}/huy` | 🔒 | |

## Quy tắc nghiệp vụ

Một thứ chỉ là bug khi nó **trái với một quy tắc**. Đây là "tài liệu yêu cầu" của Tiệm Tập Sự — khi viết bug report, hãy trích số quy tắc bị vi phạm.

| # | Quy tắc |
|---|---|
| Q1 | Danh sách sản phẩm và kết quả tìm kiếm chỉ có sản phẩm **đang bán**. |
| Q2 | Mỗi trang hiện 6 sản phẩm; phân trang phải đủ để xem **mọi** sản phẩm. |
| Q3 | Số lượng trong giỏ là số nguyên **từ 1 trở lên** và **không vượt tồn kho**. |
| Q4 | Tổng giỏ hàng = tổng của **giá × số lượng** từng dòng. |
| Q5 | Mã giảm giá chỉ dùng được khi **còn lượt** và **chưa quá ngày hết hạn**. |
| Q6 | Đặt hàng thì trừ tồn kho. Không bán quá số đang có — tồn kho **không bao giờ âm**. |
| Q7 | Chỉ huỷ được đơn **Chờ xác nhận**. Huỷ đơn thì **trả lại** số lượng vào kho. |
| Q8 | Khách chỉ xem được **đơn của chính mình**. |
| Q9 | "Đơn của tôi" hiện **tất cả** đơn của khách. |
| Q10 | Mỗi email chỉ đăng ký **một** tài khoản. |
| Q11 | Số điện thoại: 10 chữ số, bắt đầu bằng **03, 05, 07, 08 hoặc 09**. |
| Q12 | Ngày hiển thị theo kiểu Việt Nam: **ngày/tháng/năm**. |
| Q13 | Mật khẩu **không** được lưu ở dạng đọc được. |
| Q14 | `tam_tinh` của đơn = tổng chi tiết; `tong_tien` = `tam_tinh` − `giam_gia`. |
| Q15 | Mọi đơn thuộc về một khách **có thật**; mọi dòng chi tiết trỏ tới một sản phẩm **có thật**. |
| Q16 | Khi có lỗi, không để lộ chi tiết kỹ thuật (câu SQL, tên bảng, tên cột) ra ngoài. |

## Nhiệm vụ

Làm theo thứ tự. Mỗi nhiệm vụ, ghi lại: **thấy gì · ở lớp nào · vi phạm quy tắc nào · bằng chứng gì**. Làm xong một vòng rồi mới mở đáp án của vòng đó.

### Vòng 1 — So màn hình với API (F12)

1. Đếm tổng số sản phẩm bạn xem được qua các trang của danh sách. So với `total` trong response của `san-pham`.
2. Trong giỏ có sẵn 2 gói tiêu. Tổng cộng trên màn hình có đúng không? So với `tong` trong response của `gio-hang`.
3. Mở **Đơn của tôi**. Ngày đặt hiển thị có đúng không? So với `ngay_tao` trong response.
4. Vào **Tài khoản**, đổi số điện thoại thành `0356789012` rồi bấm Lưu. Tab Network có request nào được gửi không?
5. Tìm một sản phẩm hiện **"Còn hàng"** mà thực ra không còn. Gợi ý: xem `ton_kho` trong response, hoặc chạy SQL.

<details>
<summary>Đáp án vòng 1</summary>

| # | Lớp lỗi | Quy tắc | Vì sao |
|---|---|---|---|
| 1 | Giao diện | Q2 | API trả `total: 20`, `per_page: 6` → cần 4 trang, giao diện chỉ có 3. Ở thứ tự mặc định, hai sản phẩm cuối (Hộp đựng thực phẩm, Khăn lau bếp) không bao giờ hiện trong danh sách. Giao diện làm tròn xuống thay vì làm tròn lên. |
| 2 | Giao diện | Q4 | API trả `tong: 56000` (2 × 28.000), màn hình ghi 28.000 đ. Giao diện tự cộng giá mà quên nhân số lượng. Thêm vài món số lượng khác nhau sẽ thấy lệch rõ hơn. |
| 3 | Giao diện | Q12 | API trả `2026-11-22`, màn hình ghi `11/22/2026` — kiểu tháng/ngày của Mỹ. Với ngày ≤ 12 như `12/01/2026` thì không ai biết là 1/12 hay 12/1. |
| 4 | Giao diện | Q11 | Không có request nào → giao diện tự chặn. Quy tắc kiểm số điện thoại của giao diện thiếu đầu số 03. |
| 5 | Giao diện + dữ liệu | Q6 | "Bánh tráng trộn" có `ton_kho: -3` nhưng hiện "Còn hàng" và vẫn cho thêm vào giỏ. Giao diện chỉ coi đúng bằng 0 là hết hàng. Bản thân con số −3 là một bug dữ liệu nữa (xem vòng 3). |

</details>

### Vòng 2 — Gõ thẳng vào API (Console hoặc Postman)

Dùng `goiApi(...)` trong Console (cách 1) hoặc Postman (cách 2).

6. Tìm từ khoá `bánh`. Trong kết quả có sản phẩm nào **không được** xuất hiện không?
7. Thêm vào giỏ với `so_luong` lần lượt là `-2`, `0`, `"abc"`, `999`. API nhận cái nào? Rồi thử **sửa** một dòng giỏ thành `0` bằng `PATCH` — hai API có cùng luật không?
8. Đặt hàng với từng mã `GIAM10`, `TET2026`, `HETLUOT`. Mã nào lẽ ra phải bị từ chối? Gợi ý: `SELECT * FROM ma_giam_gia;`
9. Đang đăng nhập bằng `an@vd.com`, mở đơn `DH-1002`.
10. Huỷ đơn `DH-1003` (trạng thái Đã giao) bằng API.
11. Gọi `PUT toi` với một số điện thoại **hợp lệ**, ví dụ `0909000111`. So response với kết quả `GET toi` ngay sau đó.
12. Gọi `GET san-pham/abc`. Rồi thử `GET san-pham/0 OR 1=1`.
13. Đăng ký một tài khoản mới với email `an@vd.com`.
14. **Đơn của tôi** của `an@vd.com` có bao nhiêu đơn? Đếm trong database bao nhiêu?

<details>
<summary>Đáp án vòng 2</summary>

| # | Lớp lỗi | Quy tắc | Vì sao / bằng chứng |
|---|---|---|---|
| 6 | API | Q1 | Kết quả có "Bánh trung thu thập cẩm" với `dang_ban: 0`. Danh sách thường thì lọc đúng, riêng tìm kiếm quên điều kiện đang bán. |
| 7 | API | Q3 | `POST gio-hang` nhận hết: −2, 0, "abc", 999. Trong khi `PATCH` từ chối 0 với 400. Cùng một dữ liệu mà hai API có hai luật — bug kinh điển. Số âm còn làm tổng giỏ giảm: đặt hàng được với tổng tiền âm. |
| 8 | API | Q5 | `TET2026` hết hạn từ 28/02/2026 mà vẫn giảm 20%. `HETLUOT` bị từ chối đúng (còn 0 lượt). API kiểm lượt dùng nhưng quên kiểm ngày. |
| 9 | API — **nghiêm trọng** | Q8 | Xem được đơn của Trần Thị Bình (`khach_id: 2`). Chỉ cần đăng nhập là đọc được đơn của bất kỳ ai, chỉ cần đoán mã đơn — mà mã đơn thì tăng dần. |
| 10 | API | Q7 | Trả 200, đơn đã giao chuyển thành Đã huỷ. Giao diện giấu nút Huỷ với đơn này nên chỉ test qua giao diện sẽ không bao giờ thấy. |
| 11 | API | — | `PUT` trả 200 kèm số mới, `GET` lại trả số cũ; database cũng là số cũ. API báo đã lưu nhưng không lưu. |
| 12 | API — **bảo mật** | Q16 | `abc` → 500, response chứa nguyên câu SQL và thông báo lỗi của database. `0 OR 1=1` → 200, trả về một sản phẩm: đây là **SQL injection**. API ghép thẳng dữ liệu người dùng vào câu SQL. |
| 13 | API + database | Q10 | Trả 201. API không kiểm email đã tồn tại, và database cũng không có ràng buộc `UNIQUE` để chặn. |
| 14 | API | Q9 | Màn hình và API đều có 5 đơn; `SELECT COUNT(*) FROM don_hang WHERE khach_id = 1;` ra 6. Thiếu đơn cũ nhất DH-1001. API cắt còn 5 đơn mới nhất mà không phân trang, không báo. |

</details>

### Vòng 3 — Soi database (Công cụ SQL)

15. Mật khẩu của khách được lưu thế nào?
16. Có email nào bị trùng không?
17. Có sản phẩm nào tồn kho âm không?
18. Có đơn nào thuộc về một khách **không tồn tại** không?
19. Có dòng chi tiết nào trỏ tới sản phẩm **không tồn tại** không? Mở đơn đó trên màn hình — các con số có khớp không?
20. Đơn nào có `tam_tinh` không khớp tổng chi tiết?
21. Có đơn nào dùng mã giảm giá **sau ngày hết hạn** của mã đó không?

<details>
<summary>Đáp án vòng 3</summary>

```sql
-- 15. Mật khẩu để nguyên văn: '123456', 'matkhau1'… (Q13)
SELECT email, mat_khau FROM khach_hang;

-- 16. binh@vd.com: 2 tài khoản, id 2 và id 5 (Q10)
SELECT email, COUNT(*) FROM khach_hang GROUP BY email HAVING COUNT(*) > 1;

-- 17. Bánh tráng trộn: -3 (Q6)
SELECT id, ten, ton_kho FROM san_pham WHERE ton_kho < 0;

-- 18. DH-1006 thuộc khach_id 99 — không có khách nào id 99 (Q15)
SELECT d.ma_don, d.khach_id
FROM don_hang d LEFT JOIN khach_hang k ON k.id = d.khach_id
WHERE k.id IS NULL;

-- 19. DH-1008 có dòng trỏ tới sản phẩm 50 — không tồn tại (Q15)
SELECT c.don_id, c.san_pham_id
FROM chi_tiet_don c LEFT JOIN san_pham s ON s.id = c.san_pham_id
WHERE s.id IS NULL;

-- 20. DH-1003: ghi 169.000, chi tiết cộng lại 159.000 (Q14)
SELECT d.ma_don, d.tam_tinh, SUM(c.so_luong * c.don_gia) AS tong_chi_tiet
FROM don_hang d JOIN chi_tiet_don c ON c.don_id = d.id
GROUP BY d.id
HAVING d.tam_tinh <> SUM(c.so_luong * c.don_gia);

-- 21. DH-1007 dùng TET2026 ngày 22/11/2026, mã hết hạn 28/02/2026 (Q5)
SELECT d.ma_don, d.ngay_tao, m.ma, m.het_han
FROM don_hang d JOIN ma_giam_gia m ON m.ma = d.ma_giam_gia
WHERE date(d.ngay_tao) > m.het_han;
```

Câu 19 đáng chú ý nhất: đăng nhập bằng `binh@vd.com` và mở DH-1008. Màn hình chỉ có 1 dòng (110.000 đ) nhưng tổng thanh toán là 160.000 đ. Dòng sản phẩm 50 **biến mất** vì API dùng JOIN thường — đúng cái bẫy của [Bài 6](../tu-hoc/api-sql/ghep-bang/). Một lỗi dữ liệu kéo theo một màn hình "cộng không ra".

Câu 21 là **bằng chứng trong dữ liệu** cho bug ở nhiệm vụ 8: lỗi API đã từng xảy ra thật, không chỉ trên lý thuyết.
</details>

### Vòng 4 — Lần theo một bug qua cả ba lớp

22. Đăng nhập `an@vd.com`. Mở "Chảo chống dính 26cm", ghi lại tồn kho trong database. Chọn số lượng **5**, thêm vào giỏ, đặt hàng. Ở mỗi lớp — màn hình, API, database — cái gì lẽ ra phải chặn, và nó có chặn không?
23. Huỷ đơn vừa đặt. Tồn kho của chảo trong database giờ là bao nhiêu?

<details>
<summary>Đáp án vòng 4</summary>

**22.** Chảo còn 2 cái.

- **Màn hình:** trang chi tiết cho chọn 5, không kiểm tồn kho.
- **API:** `POST gio-hang` nhận 5 (nhiệm vụ 7); `POST don-hang` trả 201 mà không kiểm còn đủ hàng.
- **Database:** `ton_kho` thành **−3** — không có ràng buộc nào chặn số âm.
- Rồi quay lại màn hình: chảo hiện **"Còn hàng"** (nhiệm vụ 5).

Ba lớp đều để lọt. Viết **một bug chính** (API cho đặt quá tồn kho — Q6, nghiêm trọng nhất vì bán thứ không có) và ghi chú các lớp còn lại, hoặc tách thành bug riêng nếu dự án chia đội giao diện và API.

Để ý: nếu bạn sửa số lượng trong **giỏ hàng** thành 5 (dùng `PATCH`), API lại chặn đúng: "Chỉ còn 2 sản phẩm". Cùng một quy tắc, đường này chặn, đường kia không — test phải đi đủ mọi đường dẫn tới cùng một dữ liệu.

**23.** Đơn chuyển Đã huỷ nhưng tồn kho vẫn **−3**, không cộng lại 5 (Q7). Bug này **chỉ thấy được trong database** — màn hình và API đều báo huỷ thành công.
</details>

## Viết bug report

Chọn 3 bug bạn thấy nghiêm trọng nhất, viết theo mẫu ở [Bài 8](../tu-hoc/api-sql/bai-cuoi-khoa/) — có bằng chứng ở từng lớp, ghi rõ lớp lỗi và số quy tắc bị vi phạm. Mẫu tiêu đề:

```
[Đơn hàng] Đặt hàng thành công khi số lượng vượt tồn kho, tồn kho bị âm
```

Học SQL và API từ đầu? Đi theo series [API & SQL cho tester manual](../tu-hoc/api-sql/) — mỗi bài dùng được ngay ở đây.

## Lên một bậc: ERP Tập Sự cho cả team

Tiệm Tập Sự là sân tập một người. **ERP Tập Sự** là sân tập cho cả team: một hệ thống ERP thu nhỏ gồm mua hàng, kho, bán hàng, kế toán, với 8 vai trò và một bộ dữ liệu dùng chung. Tester A tạo đơn thì tester B thấy đơn đó và duyệt được, giống môi trường QA ở dự án thật.

| Có gì | |
|---|---|
| Nghiệp vụ | Đơn mua → duyệt → nhận hàng → trả tiền nhà cung cấp · Đơn bán → xuất kho → hoá đơn → thu tiền · Công nợ, khoá sổ, báo cáo lãi gộp, nhập–xuất–tồn |
| Spec | Hơn 50 quy tắc nghiệp vụ đánh số (PO-01, SO-05, KT-09…) để viết testcase và trích trong bug report |
| Công cụ | Giao diện, API cho Postman, Công cụ SQL, nhật ký ai làm gì, bản lưu để khôi phục dữ liệu |
| Bug | 20 bug cài sẵn, **tắt** theo mặc định; Quản trị bật lên khi cả team muốn săn bug |

ERP Tập Sự **không chạy trên trang web này**. Một người trong team chạy server trên máy mình, cả team vào bằng địa chỉ mạng nội bộ:

```
node thuc-hanh/erp/may-chu.js
```

Cách cài, tài khoản mẫu, quy tắc nghiệp vụ và API: [Hướng dẫn ERP Tập Sự](https://github.com/leona3893/don-gian-hoa/blob/main/thuc-hanh/erp/HUONG-DAN.md).
Mới vào thì bắt đầu từ [Bài tập theo vai trò](https://github.com/leona3893/don-gian-hoa/blob/main/thuc-hanh/erp/BAI-TAP.md): đi một vòng bán hàng với 3 người, thử ranh giới của luật, đối chiếu báo cáo bằng SQL, rồi bật chế độ bug để săn.

# ERP Tập Sự: bài tập mẫu cho tester mới

Mới vào ERP Tập Sự và chưa biết bắt đầu từ đâu? Làm theo thứ tự dưới đây.
Mỗi bài ghi rõ **ai làm**, **làm gì**, và **kết quả mong đợi** theo đúng quy tắc trong [HUONG-DAN.md](HUONG-DAN.md#3-quy-tắc-nghiệp-vụ-đây-là-spec-để-viết-testcase).
Thấy kết quả khác với mong đợi thì đó là một phát hiện: ghi lại và báo cho người hướng dẫn.

| Bài | Nội dung | Số người | Thời gian |
|---|---|---|---|
| [0](#bài-0--làm-quen-15-phút) | Làm quen: đăng nhập từng vai trò, xem menu | 1 | 15 phút |
| [1](#bài-1--một-vòng-bán-hàng-3-người) | Một vòng bán hàng: đơn bán → xuất kho → hoá đơn → thu tiền | 3 | 45 phút |
| [2](#bài-2--một-vòng-mua-hàng-4-người) | Một vòng mua hàng: đơn mua → duyệt → nhận hàng → trả tiền | 4 (hoặc 2) | 45 phút |
| [3](#bài-3--ranh-giới-của-luật-1-người) | Ranh giới của luật: chiết khấu, giá vốn, hạn mức, quyền | 1 | 45 phút |
| [4](#bài-4--khi-nhiều-người-cùng-làm-23-người) | Khi nhiều người cùng làm: sửa cùng lúc, tranh hàng, khoá sổ | 2–3 | 30 phút |
| [5](#bài-5--đối-chiếu-báo-cáo-bằng-sql-1-người) | Đối chiếu báo cáo bằng SQL | 1 | 45 phút |
| [6](#bài-6--săn-bug-cả-team) | Săn bug: bật chế độ bug và chạy lại các bài trên | Cả team | 1–2 giờ |

## Trước khi bắt đầu

- Mật khẩu mọi tài khoản mẫu là `123456`. Danh sách tài khoản và vai trò ở [HUONG-DAN.md mục 2](HUONG-DAN.md#2-tài-khoản-mẫu).
- **Người hướng dẫn** (tài khoản `admin`) nên vào **Quản trị → Bản lưu** và lưu một bản tên `truoc-bai-tap` trước buổi tập.
  Nếu dữ liệu bị làm rối, khôi phục bản đó là về như cũ.
- Môi trường là **dùng chung**: số đơn bạn tạo ra (ví dụ `SO-2026-0011`) có thể khác trong bài vì người khác cũng đang tạo đơn.
  Hãy ghi lại số chứng từ của mình, và ghi chú đơn bằng tên mình, ví dụ `[An] bài 1`.
- Các con số mong đợi trong bài tính trên **dữ liệu gốc**. Nếu ai đó đã sửa giá sản phẩm hay hạn mức khách hàng thì số sẽ khác.
  Gặp số lệch, mở **Nhật ký** xem ai đã sửa gì trước khi kết luận là bug.
- Mỗi bước, mở **F12 → Network** để xem request và response. Thông báo lỗi trên màn hình phải khớp với `loi` trong response.

---

## Bài 0 — Làm quen (15 phút)

1. Đăng nhập lần lượt bằng `ban1`, `kho1`, `ketoan1`, `mua1`, `admin`. Với mỗi tài khoản, ghi lại menu bên trái có những mục nào.
2. Đăng nhập `nghiviec`. Kết quả mong đợi: bị từ chối, báo tài khoản đã khoá.
3. Đăng nhập `ban1`, mở **Tổng quan**. Mỗi ô số trên đó dẫn tới danh sách nào? Bấm thử từng ô.
4. Đăng nhập `ban1`, mở **Công cụ SQL**, chạy `SELECT ten_dang_nhap, vai_tro FROM nguoi_dung;`. Cột mật khẩu trông thế nào? Vì sao?

**Câu hỏi:** vai trò Bán hàng không thấy menu Kế toán. Như vậy đã đủ để nói "Bán hàng không xem được công nợ" chưa? Thử gọi thẳng
`GET /api/bao-cao/cong-no-phai-thu` bằng token của `ban1` (xem cách gọi trong Postman ở [HUONG-DAN.md mục 5](HUONG-DAN.md#5-api-dùng-với-postman)).
Mong đợi: `403`. Giấu menu chưa phải là phân quyền; API mới là nơi phải chặn.

---

## Bài 1 — Một vòng bán hàng (3 người)

Ba vai: **Bán hàng** (`ban1`), **Kho** (`kho1`), **Kế toán** (`ketoan1`). Mỗi người ngồi một máy và chỉ làm phần của mình.
Trước khi bắt đầu, `kho1` mở **Kho → Tồn kho** và ghi lại tồn của *Giấy A4 80gsm* và *Chuột không dây* ở **Kho Hà Nội**.

| # | Ai | Làm gì | Kết quả mong đợi |
|---|---|---|---|
| 1 | `ban1` | Tạo đơn bán cho **KH-001**, kho **Hà Nội**, ghi chú `[tên bạn] bài 1`. Dòng 1: *Giấy A4 80gsm*, SL 20, chiết khấu 5%. Dòng 2: *Chuột không dây*, SL 5, không chiết khấu. Lưu. | Đơn ở **Nháp**. Tiền hàng 2.900.000 đ, thuế 290.000 đ, tổng **3.190.000 đ**. Dòng 1: thành tiền 1.805.000, thuế 180.500 (thuế tính *sau* chiết khấu, SO-03). |
| 2 | `ban1` | Bấm **Xác nhận**. | Đơn sang **Đã xác nhận**. Tồn kho **chưa** đổi (SO-09). |
| 3 | `ban1` | Tìm nút xuất kho trên đơn. | Không có. Gọi thẳng `POST don-ban/<số đơn>/xuat-kho` → `403` (SO-08). |
| 4 | `kho1` | Vào **Bán hàng → Đơn bán hàng**, tích ô **Chờ xuất kho**, mở đơn của `ban1`. Xuất **12** ram giấy và **5** chuột. | Có phiếu `XK-…`. Đơn sang **Giao một phần**. Tồn giấy giảm 12, chuột giảm 5. |
| 5 | `ketoan1` | Mở đơn, bấm **Lập hoá đơn**. | Hoá đơn gồm đúng phần đã giao (12 giấy, 5 chuột), tổng **2.395.800 đ**. Hạn thanh toán = ngày hoá đơn + **30 ngày** (số ngày được nợ của KH-001, KT-07). |
| 6 | `kho1` | Thử xuất tiếp **9** ram giấy. | Bị chặn: chỉ còn 8 chưa xuất (SO-08). |
| 7 | `kho1` | Xuất **8** ram giấy còn lại. | Đơn sang **Đã giao**. |
| 8 | `ketoan1` | Lập hoá đơn lần nữa. | Hoá đơn thứ hai chỉ có 8 ram giấy, tổng **794.200 đ**. Đơn sang **Hoàn thành**. |
| 9 | `ketoan1` | Lập thêm hoá đơn lần ba (qua API nếu giao diện không có nút). | `409`: không còn gì để lập (HD-01). |
| 10 | `ketoan1` | Lập phiếu thu cho KH-001, thu **999.999.999 đ** vào hoá đơn thứ nhất. | Bị chặn: không thu quá số còn nợ (KT-02). |
| 11 | `ketoan1` | Lập phiếu thu chuyển khoản: thu đủ hoá đơn thứ nhất, thu **500.000 đ** cho hoá đơn thứ hai, trong **cùng một phiếu**. | Hoá đơn 1: **Đã thanh toán**. Hoá đơn 2: **Thanh toán một phần**, còn nợ 294.200 đ. |
| 12 | Cả ba | Mở **Nhật ký**, lọc theo số đơn. | Thấy đủ các bước trên, đúng người làm, đúng thứ tự. |

**Kiểm thêm sau khi xong:**

- `kho1`: mở sản phẩm *Giấy A4 80gsm* (Danh mục → Sản phẩm), xem khung **Thẻ kho**. Có hai dòng xuất (−12, −8) với số phiếu XK, tồn sau mỗi dòng cộng dồn đúng.
- `ketoan1`: **Công nợ phải thu** của KH-001 tăng đúng bằng số còn nợ (294.200 đ).
- Thử huỷ phiếu xuất đầu tiên (`kho1`). Mong đợi: bị chặn vì hàng trên phiếu đã lập hoá đơn (HD-05).
  Muốn huỷ được thì phải làm ngược lại đúng thứ tự: huỷ phiếu thu → huỷ hoá đơn → huỷ phiếu xuất. Thử đi ngược cả chuỗi và xem trạng thái đơn đổi thế nào ở mỗi bước.

---

## Bài 2 — Một vòng mua hàng (4 người)

Bốn vai: **người tạo đơn** (`mua1`), **người duyệt** (`mua2`), **Kho** (`kho1`), **Kế toán** (`ketoan1`).
Ít người thì một người đăng nhập lần lượt nhiều tài khoản, nhưng `mua1` và `mua2` phải là hai tài khoản khác nhau.

| # | Ai | Làm gì | Kết quả mong đợi |
|---|---|---|---|
| 1 | `mua1` | Tạo đơn mua từ **NCC-001**, kho Hà Nội: *Giấy A4 70gsm*, SL 50, đơn giá **62.000**. Gửi duyệt. | Đơn ở **Chờ duyệt**, tổng **3.410.000 đ** (3.100.000 + VAT 10%). |
| 2 | `mua1` | Tự duyệt đơn của mình. | Bị chặn (PO-08, maker–checker). |
| 3 | `mua2` | Duyệt đơn. | Đơn sang **Đã duyệt**. |
| 4 | `ketoan1` | Lập phiếu chi trả trước 1.000 đ cho đơn này. | Bị chặn: hàng chưa nhận thì chưa trả được (KT-03). |
| 5 | `kho1` | Nhận hàng **30** ram. | Có phiếu `NK-…`, đơn sang **Nhận một phần**, tồn Hà Nội tăng 30. |
| 6 | `ketoan1` | Lập phiếu chi trả đủ 3.410.000 đ. | Bị chặn: chỉ được trả tới giá trị hàng đã nhận = 30 × 62.000 × 1,1 = **2.046.000 đ** (KT-03). |
| 7 | `ketoan1` | Lập phiếu chi **2.046.000 đ**. | Thành công. **Công nợ phải trả** của NCC-001 không tăng thêm vì đơn này. |
| 8 | `kho1` | Huỷ phiếu nhập ở bước 5. | Bị chặn: đã trả tiền cho số hàng này, phải huỷ phiếu chi trước (KT-06). |
| 9 | `kho1` | Nhận nốt **20** ram. | Đơn sang **Hoàn thành**. Công nợ phải trả của NCC-001 tăng **1.364.000 đ**. |

**Thêm một ca hạn mức:** `mua1` tạo đơn từ **NCC-003**, 18 *Màn hình 24 inch* (tiền hàng 47.700.000 đ, gồm thuế **52.470.000 đ**), gửi duyệt.
`mua2` duyệt → mong đợi bị chặn vì tổng **gồm thuế** vượt 50 triệu (PO-09). Chỉ `admin` duyệt được.
Đây là ca biên điển hình: tiền hàng dưới 50 triệu nhưng tổng gồm thuế lại vượt.

---

## Bài 3 — Ranh giới của luật (1 người)

Mỗi luật có một con số. Test ở **đúng con số đó** và **ngay sát bên cạnh**. Ghi lại mỗi ca: giá trị nhập, kết quả thấy, kết quả mong đợi.

| # | Đăng nhập | Ca test | Kết quả mong đợi |
|---|---|---|---|
| 1 | `ban1` | Đơn cho **KH-003**, 2 hộp *Bút bi xanh*, chiết khấu **10%** → xác nhận. | Xác nhận được: đúng bằng mức tối đa vẫn hợp lệ (SO-05). |
| 2 | `ban1` | Như trên, chiết khấu **11%**. | Lưu được, nhưng xác nhận bị chặn: chỉ Quản trị (SO-05). |
| 3 | `ban1` | Đơn *Giấy A4 70gsm* (giá vốn 64.000, giá bán 78.000), chiết khấu **17%**. | Lưu được: giá sau chiết khấu 64.740 ≥ giá vốn. |
| 4 | `ban1` | Như trên, chiết khấu **18%**. | Không lưu được: giá sau chiết khấu 63.960 < giá vốn, kể cả `admin` cũng bị chặn (SO-04). |
| 5 | `ban2` | Đơn cho **KH-005**, kho TP.HCM, 2 cuộn *Băng keo trong* (30.800 đ) → xác nhận. | Bị chặn: KH-005 đang nợ 1.215.300 đ, hạn mức 1.000.000 đ (KT-08). **Tự tìm** 1.215.300 đ đến từ đâu (gợi ý: KH-005 chưa có hoá đơn nào). |
| 6 | `ban1` | Tìm **KH-010** trong ô chọn khách khi tạo đơn. Rồi gọi API tạo đơn với `"khach_hang_id": 10`. | Giao diện không có KH-010; API trả `400` vì khách ngừng giao dịch (SO-01). Phải thử cả hai lớp. |
| 7 | `ban1` | Tạo đơn với ngày đặt là **ngày mai**. Rồi ngày hẹn giao **trước** ngày đặt. | Cả hai bị chặn (SO-02). |
| 8 | `ban1` | Đơn có hai dòng **cùng một sản phẩm**. Đơn có SL `0`, `-1`, `1.5`, `"abc"` (qua API). | Đều bị chặn với `400` và thông báo nói rõ dòng nào sai (SO-02). |
| 9 | `ketoan1` | **Kế toán → Khoá sổ**: dời ngày khoá về **trước** 31/10/2026. | Bị chặn: Kế toán chỉ dời về sau (KT-09). |
| 10 | `kho1` | Gọi `POST don-ban/SO-2026-0007/xac-nhan`. | `403`: Kho không xác nhận đơn bán. |

**Câu hỏi:** ở ca 2, nút **Xác nhận** của `ban1` bị ẩn hay vẫn hiện rồi báo lỗi? Giao diện có nói *vì sao* không xác nhận được không?
Một thông báo rõ ràng cũng là thứ cần test.

---

## Bài 4 — Khi nhiều người cùng làm (2–3 người)

Đây là những bug chỉ xuất hiện trong môi trường dùng chung, một người test một mình sẽ không bao giờ gặp.

**4.1 Hai người sửa cùng một đơn** (`ban1` và `admin`)

1. `ban1` tạo một đơn bán Nháp bất kỳ.
2. `ban1` và `admin` **cùng mở** màn hình sửa đơn đó.
3. `ban1` đổi ghi chú thành `A`, lưu. Sau đó `admin` đổi ghi chú thành `B`, lưu.

Mong đợi: lần lưu thứ hai bị chặn với `409`, báo đơn vừa được người khác thay đổi. Ghi chú vẫn là `A`, không bị ghi đè âm thầm (SO-06).

**4.2 Hai đơn tranh cùng một lô hàng** (`ban1`, `ban2`, `kho1`)

1. Xem tồn *Webcam Full HD* ở **Kho TP.HCM** (dữ liệu gốc: 2 cái).
2. `ban1` tạo đơn cho **KH-002**, `ban2` tạo đơn cho **KH-008**, mỗi đơn 2 webcam, kho TP.HCM. Cả hai cùng xác nhận.
3. `kho1` xuất kho đơn của `ban1`, rồi xuất kho đơn của `ban2`.

Mong đợi: cả hai đơn đều xác nhận được (SO-09: xác nhận không giữ hàng). Lần xuất thứ hai bị chặn `409` vì không đủ tồn, và tồn không bao giờ âm (KHO-03).

**Câu hỏi thảo luận:** hệ thống chạy đúng spec, nhưng khách của `ban2` đã được hứa giao hàng. Đây là bug, là rủi ro, hay là góp ý cải tiến?
Bạn sẽ ghi nó lại thế nào, và gửi cho ai?

**4.3 Khoá sổ ảnh hưởng tới mọi người** (cần `admin` có mặt)

1. `admin` tạo bản lưu trước. `ketoan1` khoá sổ đến **30/11/2026**.
2. `kho1` huỷ phiếu chuyển kho `CK-2026-0001` (ngày 21/11). `ketoan1` lập phiếu thu ngày 30/11.
3. `ketoan1` mở lại sổ về 31/10/2026. Sau đó `admin` làm việc này.

Mong đợi ở bước 2: cả hai bị chặn `409`, thông báo nêu ngày khoá sổ (KT-09). Bước 3: `ketoan1` bị chặn, `admin` làm được.
**Nhớ để `admin` mở lại sổ về 31/10/2026** khi xong, vì khoá sổ chặn cả team.

---

## Bài 5 — Đối chiếu báo cáo bằng SQL (1 người)

Đăng nhập `ketoan1`. Một báo cáo đúng là báo cáo **khớp với dữ liệu gốc** bên dưới nó.
Tự viết câu SQL trong **Công cụ SQL** trước, rồi mới so với đáp án.

1. **Công nợ phải thu:** dòng **Tổng**, cột **Còn nợ** ở báo cáo có bằng tổng `tong_tien − da_thu` của các hoá đơn còn hiệu lực không?
2. **Tuổi nợ:** hoá đơn nào đang quá hạn, quá bao nhiêu ngày? So với cột tuổi nợ trong báo cáo (KT-10: tính từ **hạn thanh toán**, không phải ngày hoá đơn).
3. **Thẻ kho:** với mọi sản phẩm ở mọi kho, tổng các dòng thẻ kho có bằng tồn hiện tại không (KHO-07)?
4. **Lãi gộp tháng 11/2026** của *Giấy A4 70gsm*: doanh thu, giá vốn, lãi gộp bao nhiêu? So với báo cáo Lãi gộp (theo sản phẩm, từ 01/11 đến 30/11).
5. **Nhập–xuất–tồn** tháng 11 của *Giấy A4 70gsm*: kiểm `đầu kỳ + nhập − xuất = cuối kỳ`. Rồi xem kỳ từ 01/11 đến **hôm nay**: tồn cuối kỳ có bằng tồn hiện tại không (KT-12)?

<details>
<summary>Đáp án tham khảo</summary>

```sql
-- 1. Tổng còn nợ của hoá đơn đã phát hành
SELECT SUM(tong_tien - da_thu) AS con_no
FROM hoa_don WHERE trang_thai = 'DA_PHAT_HANH';

-- 2. Hoá đơn còn nợ và số ngày quá hạn (âm = còn trong hạn)
SELECT so_ct, ngay_hd, han_tt, tong_tien - da_thu AS con_no,
       CAST(julianday('now', 'localtime') - julianday(han_tt) AS INTEGER) AS qua_han_ngay
FROM hoa_don
WHERE trang_thai = 'DA_PHAT_HANH' AND tong_tien > da_thu
ORDER BY qua_han_ngay DESC;

-- 3. Thẻ kho lệch tồn: đúng thì không ra dòng nào
SELECT t.san_pham_id, t.kho_id, t.so_luong AS ton, COALESCE(SUM(k.thay_doi), 0) AS tong_the_kho
FROM ton_kho t
LEFT JOIN the_kho k ON k.san_pham_id = t.san_pham_id AND k.kho_id = t.kho_id
GROUP BY t.san_pham_id, t.kho_id
HAVING ton != tong_the_kho;

-- 4. Lãi gộp tháng 11 của một sản phẩm, dùng giá vốn chụp lúc lập hoá đơn
SELECT s.ma,
       SUM(d.so_luong) AS so_luong,
       SUM(d.thanh_tien) AS doanh_thu,
       SUM(d.so_luong * d.gia_von) AS gia_von,
       SUM(d.thanh_tien) - SUM(d.so_luong * d.gia_von) AS lai_gop
FROM hoa_don_dong d
JOIN hoa_don h ON h.id = d.hoa_don_id
JOIN san_pham s ON s.id = d.san_pham_id
WHERE h.trang_thai = 'DA_PHAT_HANH'
  AND h.ngay_hd BETWEEN '2026-11-01' AND '2026-11-30'
  AND s.ma = 'VPP-GIAY-A4-70'
GROUP BY s.ma;
```

Trên dữ liệu gốc:

- Câu 2: `HD-2026-0002` quá hạn từ 01/12/2026 (hạn 30/11/2026). Trong tháng 12/2026, các hoá đơn mẫu khác còn trong hạn.
- Câu 4: 90 ram, doanh thu **7.020.000 đ**, giá vốn **5.580.000 đ** (giá mua lúc lập hoá đơn là 62.000), lãi gộp **1.440.000 đ**.
  Giá mua *hiện tại* của sản phẩm là 64.000. Báo cáo mà ra giá vốn 5.760.000 là đang dùng sai giá (KT-11).
- Câu 3: không ra dòng nào. Trang Công cụ SQL cũng có sẵn các **mẫu kiểm tra** như "Thẻ kho lệch tồn", "Đã thu ≠ tổng phiếu thu"
  để so với câu bạn tự viết.

</details>

---

## Bài 6 — Săn bug (cả team)

ERP Tập Sự có 20 bug cài sẵn, **tắt** theo mặc định. Bài này bật chúng lên để cả team đi tìm.

**Người hướng dẫn chuẩn bị:**

1. **Quản trị → Bản lưu**: lưu bản `truoc-san-bug`.
2. **Quản trị → Cấu hình → Bật chế độ bug**. Một dải hồng hiện trên đầu trang của mọi người.
3. Chia team thành các nhóm theo vùng: **Mua hàng**, **Kho**, **Bán hàng**, **Kế toán**. Mỗi nhóm giữ tài khoản của vai trò đó.

**Tester làm:**

1. **Chạy lại Bài 1 đến Bài 4** với chế độ bug đang bật. Bước nào cho kết quả khác cột "Kết quả mong đợi" thì đó là một bug.
   Chỉ riêng cách này đã tìm ra được hơn nửa số bug.
2. Đọc lại các quy tắc trong [HUONG-DAN.md mục 3](HUONG-DAN.md#3-quy-tắc-nghiệp-vụ-đây-là-spec-để-viết-testcase) của vùng mình.
   Với mỗi quy tắc, tự hỏi: *nếu dev làm sai luật này thì sai kiểu gì?*, rồi thử đúng ca đó.
3. Chạy các **mẫu kiểm tra** trong Công cụ SQL sau mỗi thao tác. Có bug mà màn hình và API đều báo thành công, chỉ dữ liệu mới lộ ra.
4. Mục tiêu: mỗi người tìm **ít nhất 5 bug**, mỗi bug có:
   - title theo dạng `[Module / Chức năng] Kết quả thực tế + ở đâu + khi nào`, ví dụ:
     `[Đơn bán / Xác nhận] Bán hàng không tự xác nhận được đơn có chiết khấu đúng bằng 10%`;
   - các bước tái hiện, kết quả thực tế, kết quả mong đợi, số quy tắc bị vi phạm;
   - bằng chứng ở lớp nào thấy được: ảnh màn hình, request/response, câu SQL và kết quả.

**Gợi ý vùng để soi** (không phải đáp án):

| Vùng | Soi vào |
|---|---|
| Mua hàng | Ai được duyệt đơn nào; hạn mức tính trên số nào; thuế của đơn nhiều dòng có VAT khác nhau; lọc danh sách theo ngày |
| Kho | Nhận nhiều hơn số đặt; huỷ phiếu xong tồn và thẻ kho có về đúng không; chuyển kho nhiều hơn số đang có |
| Bán hàng | Thuế của dòng có chiết khấu; chiết khấu ở đúng mức tối đa; khách ngừng giao dịch; hạn mức công nợ của khách đang có đơn chờ |
| Kế toán | Lập hoá đơn nhiều lần; giá trên hoá đơn khi giá sản phẩm vừa đổi; thu nhiều hơn số nợ; huỷ phiếu thu; tuổi nợ; khoá sổ khi huỷ chứng từ; giá vốn trong lãi gộp |

**Kết thúc buổi:** người hướng dẫn tắt chế độ bug và khôi phục bản `truoc-san-bug`.
Đối chiếu kết quả của team với danh sách bug ở [HUONG-DAN.md mục 6](HUONG-DAN.md#6-dành-cho-quản-trị-chế-độ-bug) (phần thu gọn, **chỉ người hướng dẫn mở**).

<details>
<summary>Dành cho người hướng dẫn: bước nào trong các bài lộ ra bug nào</summary>

| Bài, bước | Bug |
|---|---|
| Bài 1 bước 1 | B9: thuế dòng 1 ra 190.000 thay vì 180.500, tổng đơn 3.199.500 |
| Bài 1 bước 9 | B13: lập được hoá đơn lần ba (lập trùng) |
| Bài 1 bước 10 | B15: thu được 999.999.999 đ |
| Bài 1, đi ngược chuỗi | B16 (huỷ phiếu thu không trả lại nợ), B10 (huỷ phiếu xuất không trừ "đã xuất") |
| Bài 2 bước 2 | B1: `mua1` tự duyệt được |
| Bài 2 bước 5 | B4: nhận được nhiều hơn số đặt (thử nhận 999) |
| Bài 2, ca hạn mức | B2: `mua2` duyệt được đơn 52.470.000 đ |
| Bài 3 ca 1 | B12: chiết khấu đúng 10% cũng bị bắt Quản trị xác nhận |
| Bài 3 ca 5 | B20: xác nhận được đơn cho KH-005 |
| Bài 3 ca 6 | B14: API tạo được đơn cho KH-010 |
| Bài 4.3 | B18: huỷ được `CK-2026-0001` khi sổ đã khoá |
| Bài 5 câu 2 | B17: báo cáo xếp hoá đơn còn trong hạn vào cột quá hạn |
| Bài 5 câu 4 | B19: giá vốn 5.760.000 (dùng giá mua hiện tại) |

Còn lại B3, B5, B6, B7, B8, B11 không nằm trong các bài trên. Đó là phần thưởng cho ai đọc kỹ quy tắc ở bước 2.

</details>

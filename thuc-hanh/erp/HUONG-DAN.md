# ERP Tập Sự: môi trường ERP dùng chung để team tester thực hành

Đây là một ERP thu nhỏ của "Công ty TNHH Tập Sự", một công ty bịa chuyên phân phối văn phòng phẩm và thiết bị.
Cả team cùng dùng **một server và một bộ dữ liệu**: tester A tạo đơn thì tester B thấy đơn đó và duyệt được, giống môi trường QA thật.

**Giai đoạn 1** gồm Danh mục, Mua hàng, Kho, Người dùng & phân quyền, Nhật ký, Công cụ SQL.
**Giai đoạn 2** thêm Bán hàng: khách hàng, đơn bán, xuất kho, hoá đơn.
**Giai đoạn 3** thêm Kế toán: phiếu thu, phiếu chi, công nợ phải thu/phải trả, hạn mức công nợ, khoá sổ, báo cáo (lãi gộp, nhập–xuất–tồn).

Một vòng nghiệp vụ đầy đủ: **mua → nhận hàng → trả tiền nhà cung cấp**, **bán → xuất kho → hoá đơn → thu tiền khách**, cuối kỳ **xem báo cáo → khoá sổ**.

**Mới vào, chưa biết bắt đầu từ đâu?** Làm theo [BAI-TAP.md](BAI-TAP.md): 7 bài tập theo vai trò, từ làm quen, đi một vòng bán hàng với 3 người, tới bật chế độ bug để săn bug.

Server đang chạy dữ liệu của giai đoạn trước? Chỉ cần lấy code mới rồi bật lại server: dữ liệu cũ và các bản lưu tự được nâng cấp,
không mất gì. Muốn có đủ chứng từ mẫu của các giai đoạn mới thì Quản trị bấm **Đặt lại toàn bộ về dữ liệu gốc**.

## 1. Chạy server (một máy trong team làm việc này)

Cần Node 18 trở lên. Không cần `npm install`.

```bash
node thuc-hanh/erp/may-chu.js
```

Cửa sổ dòng lệnh in ra địa chỉ để gửi cho cả team, ví dụ `http://192.168.1.20:3100/`.
Cửa sổ này cũng là log của server: mỗi request in một dòng, kèm IP của người gọi.

**Windows chặn máy khác vào?** Mở PowerShell bằng quyền Administrator và chạy:

```powershell
New-NetFirewallRule -DisplayName "ERP Tap Su 3100" -Direction Inbound -Protocol TCP -LocalPort 3100 -Action Allow -Profile Private
```

Mạng Wi-Fi công ty cần ở chế độ *Private*. Nếu đang là *Public* thì vào Settings → Network để đổi.

| Biến môi trường | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3100` | Cổng |
| `HOST` | `0.0.0.0` | `0.0.0.0` = máy khác trong LAN vào được; `127.0.0.1` = chỉ máy này |
| `THU_MUC_DU_LIEU` | `thuc-hanh/erp/du-lieu-chay/` | Nơi lưu `erp.db` và các bản lưu (đã gitignore) |

Tắt server rồi bật lại thì dữ liệu vẫn còn. Lần chạy đầu tiên, server tự tạo dữ liệu mẫu.

## 2. Tài khoản mẫu

Mật khẩu của mọi tài khoản đều là `123456`.

| Tài khoản | Họ tên | Vai trò | Được làm gì |
|---|---|---|---|
| `admin` | Trần Quản Trị | Quản trị | Mọi việc; duyệt đơn vượt hạn mức, xác nhận đơn bán vượt chiết khấu/hạn mức công nợ, phiếu chi lớn, mở sổ; quản lý người dùng, cấu hình, bản lưu |
| `mua1`, `mua2` | Nguyễn Thị Lan, Lê Văn Minh | Mua hàng | Tạo/sửa đơn mua, duyệt đơn **của người khác** trong hạn mức, sửa sản phẩm và nhà cung cấp |
| `kho1`, `kho2` | Phạm Văn Hùng, Võ Thị Mai | Kho | Nhận hàng, xuất kho cho đơn bán, chuyển kho, điều chỉnh tồn, huỷ phiếu kho |
| `ban1`, `ban2` | Đỗ Quốc Bảo, Phan Thị Ngọc | Bán hàng | Tạo/sửa/xác nhận/huỷ đơn bán, sửa khách hàng |
| `ketoan1` | Bùi Thu Hà | Kế toán | Lập/huỷ hoá đơn, phiếu thu, phiếu chi (trong hạn mức chi); khoá sổ; xem báo cáo công nợ, lãi gộp |
| `nghiviec` | Hoàng Văn Cũ | Mua hàng | **Đã khoá**: đăng nhập sẽ bị từ chối |

Khuyến nghị: Quản trị tạo **tài khoản riêng cho từng tester** ở trang Quản trị. Nhờ vậy nhật ký ghi đúng ai đã làm gì.

## 3. Quy tắc nghiệp vụ (đây là "spec" để viết testcase)

### Đơn mua (PO)

```
Nháp ──gửi duyệt──▶ Chờ duyệt ──duyệt──▶ Đã duyệt ──nhận hàng──▶ Nhận một phần ──nhận đủ──▶ Hoàn thành
  ▲                    │                    │
  └──sửa── Từ chối ◀───┘ từ chối             └──huỷ──▶ Đã huỷ   (Nháp / Chờ duyệt / Từ chối cũng huỷ được)
```

| # | Quy tắc |
|---|---|
| PO-01 | Chỉ Mua hàng và Quản trị được tạo đơn. Đơn mới luôn ở trạng thái **Nháp**. Số đơn có dạng `PO-<năm>-<4 số>`, tăng dần theo năm của ngày đặt. |
| PO-02 | Đơn cần ít nhất 1 dòng, tối đa 50 dòng; một sản phẩm không được lặp trên hai dòng; số lượng là số nguyên ≥ 1; đơn giá ≥ 0, nếu bỏ trống thì lấy giá mua của sản phẩm. |
| PO-03 | Nhà cung cấp, kho và sản phẩm phải đang hoạt động. |
| PO-04 | Ngày đặt không được sau hôm nay. Ngày dự kiến nhận không được trước ngày đặt. |
| PO-05 | Thuế tính **theo từng dòng** với VAT của sản phẩm, làm tròn mỗi dòng: `thuế dòng = round(SL × đơn giá × VAT%)`. Tổng = tiền hàng + tổng thuế các dòng. |
| PO-06 | Chỉ sửa được khi đơn ở **Nháp** hoặc **Từ chối**, và chỉ người tạo hoặc Quản trị được sửa. Sửa một đơn bị từ chối sẽ đưa nó về Nháp. |
| PO-07 | Khi sửa phải gửi kèm `phien_ban` đang có. Nếu người khác đã thay đổi đơn trước đó, server trả **409** và không ghi gì. |
| PO-08 | **Maker–checker:** người tạo đơn **không được tự duyệt hay tự từ chối** đơn của mình, kể cả Quản trị. |
| PO-09 | Đơn có **tổng tiền gồm thuế** vượt hạn mức (mặc định 50.000.000 đ) chỉ Quản trị được duyệt hoặc từ chối. |
| PO-10 | Từ chối và huỷ **bắt buộc có lý do**. |
| PO-11 | Đơn đã nhận hàng (Nhận một phần, Hoàn thành) thì không huỷ được. Phải huỷ hết các phiếu nhập của đơn trước. |

### Đơn bán (SO) và hoá đơn

```
Nháp ──xác nhận──▶ Đã xác nhận ──xuất kho──▶ Giao một phần ──xuất đủ──▶ Đã giao ──lập hoá đơn đủ──▶ Hoàn thành
  │                    │
  └──────huỷ───────────┴──▶ Đã huỷ          (đã xuất kho thì phải huỷ các phiếu xuất trước)
```

| # | Quy tắc |
|---|---|
| SO-01 | Chỉ Bán hàng và Quản trị được tạo đơn. Đơn mới ở **Nháp**, số đơn dạng `SO-<năm>-<4 số>`. Khách hàng, kho, sản phẩm phải đang hoạt động. |
| SO-02 | Đơn cần 1–50 dòng, không lặp sản phẩm, số lượng nguyên ≥ 1. Đơn giá bỏ trống thì lấy **giá bán** của sản phẩm. Ngày đặt không sau hôm nay; ngày hẹn giao không trước ngày đặt. |
| SO-03 | Chiết khấu theo dòng, số nguyên 0–50 (%). Tiền dòng: `thành tiền = round(SL × đơn giá × (100 − CK) / 100)`, `thuế = round(thành tiền × VAT%)`: **thuế tính trên tiền sau chiết khấu**. |
| SO-04 | Giá sau chiết khấu không được thấp hơn **giá vốn** (giá mua của sản phẩm): không bán lỗ, kể cả Quản trị. |
| SO-05 | Đơn có dòng chiết khấu **vượt** mức tối đa (mặc định 10%) thì Bán hàng không tự xác nhận được, chỉ Quản trị xác nhận. Đúng bằng 10% vẫn tự xác nhận được. |
| SO-06 | Chỉ sửa được khi Nháp, chỉ người tạo hoặc Quản trị; phải gửi `phien_ban` (sai → 409), giống PO-07. |
| SO-07 | Huỷ đơn: chỉ khi Nháp hoặc Đã xác nhận, bởi người tạo hoặc Quản trị, bắt buộc có lý do. |
| SO-08 | Xuất kho: chỉ Kho và Quản trị; đơn ở Đã xác nhận hoặc Giao một phần; mỗi dòng không quá số còn lại; **không quá tồn của kho xuất** (409). Xuất từ kho ghi trên đơn. Số phiếu `XK-<năm>-<4 số>`. |
| SO-09 | Xác nhận đơn **không giữ hàng**: tồn chỉ giảm khi xuất kho, nên hai đơn đã xác nhận có thể tranh nhau cùng một lô hàng. |
| HD-01 | Lập hoá đơn: chỉ Kế toán và Quản trị. Hoá đơn gồm **toàn bộ phần đã giao mà chưa lập hoá đơn**, theo đơn giá và chiết khấu đã chốt trên đơn. Không còn gì để lập thì 409. Số `HD-<năm>-<4 số>`. |
| HD-02 | Hoá đơn lưu lại tên, MST, địa chỉ khách **tại thời điểm lập**: sửa khách hàng sau đó không làm đổi hoá đơn cũ. |
| HD-03 | Ngày hoá đơn không sau hôm nay và không trước ngày đặt. |
| HD-04 | Huỷ hoá đơn: chỉ Kế toán và Quản trị, bắt buộc có lý do. Phần hàng của hoá đơn trở lại "chưa lập hoá đơn" và trạng thái đơn được tính lại. |
| HD-05 | Không huỷ được phiếu xuất khi hàng trên phiếu đó đã được lập hoá đơn: phải huỷ hoá đơn trước (409). |

### Kế toán

| # | Quy tắc |
|---|---|
| KT-01 | Phiếu thu, phiếu chi: chỉ Kế toán và Quản trị. Số `PT-<năm>-<4 số>` / `PC-<năm>-<4 số>`. Phương thức `TIEN_MAT` hoặc `CHUYEN_KHOAN`. Ngày không sau hôm nay. |
| KT-02 | Một phiếu thu phân bổ tiền cho **một hoặc nhiều hoá đơn của cùng một khách**; mỗi hoá đơn không thu quá **số còn nợ**; ngày thu không trước ngày hoá đơn. Thu một phần được. |
| KT-03 | Một phiếu chi phân bổ cho một hoặc nhiều đơn mua của cùng nhà cung cấp; chỉ trả tới **giá trị hàng đã nhận** (SL đã nhận × đơn giá + VAT từng dòng) trừ số đã trả. Hàng chưa nhận thì chưa trả được. |
| KT-04 | Phiếu chi có tổng tiền **vượt hạn mức chi** (mặc định 20.000.000 đ) thì chỉ Quản trị lập được. |
| KT-05 | Huỷ phiếu thu/chi: bắt buộc có lý do; số đã thu/đã trả được trả lại cho hoá đơn/đơn mua. |
| KT-06 | Hoá đơn đã có tiền thu thì **không huỷ được** — huỷ phiếu thu trước. Phiếu nhập kho mà huỷ đi làm giá trị hàng đã nhận thấp hơn số đã trả nhà cung cấp thì **không huỷ được** — huỷ phiếu chi trước. |
| KT-07 | Hạn thanh toán của hoá đơn = ngày hoá đơn + **số ngày được nợ** của khách (chụp lúc lập hoá đơn). Quá hạn = còn nợ và đã qua hạn. |
| KT-08 | **Hạn mức công nợ** của khách (bỏ trống = không giới hạn). Dư nợ = hoá đơn chưa thu + phần chưa lập hoá đơn của các đơn đã xác nhận. Xác nhận đơn mà dư nợ + tổng đơn vượt hạn mức thì Bán hàng bị chặn, chỉ Quản trị xác nhận được. |
| KT-09 | **Khoá sổ** đến ngày X: không ai lập hoặc huỷ được phiếu kho, hoá đơn, phiếu thu/chi có ngày chứng từ ≤ X (409). Kế toán chỉ dời ngày khoá về sau và trước hôm nay; lùi lại hoặc mở sổ cần Quản trị. Mặc định khoá đến 31/10/2026. |
| KT-10 | Công nợ phải thu chia tuổi nợ theo số ngày **quá hạn** (trong hạn, 1–30, 31–60, trên 60). Phải trả = hàng đã nhận − đã trả, theo nhà cung cấp. |
| KT-11 | Lãi gộp từ hoá đơn đã phát hành trong kỳ: doanh thu = tiền hàng sau chiết khấu (chưa VAT); giá vốn = SL × giá mua **chụp lúc lập hoá đơn**. Chỉ Kế toán và Quản trị xem công nợ, lãi gộp. |
| KT-12 | Nhập–xuất–tồn theo ngày chứng từ; phiếu đã huỷ không tính; xem tất cả kho thì không tính chuyển kho. Mỗi dòng luôn đúng **tồn đầu + nhập − xuất = tồn cuối**, và tồn cuối đến hôm nay bằng tồn kho hiện tại. |

### Kho

| # | Quy tắc |
|---|---|
| KHO-01 | Nhận hàng: chỉ Kho và Quản trị; đơn phải ở Đã duyệt hoặc Nhận một phần; mỗi dòng không nhận quá số còn lại; phải nhận ít nhất 1 sản phẩm. Hàng nhập vào kho ghi trên đơn. |
| KHO-02 | Nhận thiếu thì đơn sang **Nhận một phần**; nhận đủ mọi dòng thì sang **Hoàn thành**. |
| KHO-03 | Tồn kho **không bao giờ âm**: chuyển kho, điều chỉnh giảm, huỷ phiếu đều bị chặn (409) nếu làm tồn âm. |
| KHO-04 | Chuyển kho: kho đi khác kho đến, cả hai đang hoạt động. Hàng trừ ở kho đi và cộng ở kho đến ngay lập tức. |
| KHO-05 | Điều chỉnh tồn: bắt buộc có lý do; số lượng dương để tăng, âm để giảm, không được bằng 0. |
| KHO-06 | Huỷ phiếu kho: bắt buộc có lý do; mọi thay đổi tồn của phiếu được đảo ngược. Huỷ phiếu nhập thì trừ lại "đã nhận" trên đơn mua; huỷ phiếu xuất thì trừ lại "đã xuất" trên đơn bán; trạng thái đơn được tính lại. |
| KHO-07 | Mỗi lần tồn đổi, hệ thống ghi một dòng vào **thẻ kho**. Tổng các thay đổi trên thẻ kho luôn bằng tồn hiện tại. |
| KHO-08 | Ngày chứng từ không được sau hôm nay. Ngày nhận hàng không được trước ngày đặt. |

### Danh mục & người dùng

| # | Quy tắc |
|---|---|
| DM-01 | Mã (SKU, mã nhà cung cấp, mã khách hàng, mã kho) là duy nhất, viết hoa, 2–20 ký tự gồm chữ, số và `-`. **Không đổi được mã** sau khi tạo. |
| DM-02 | Giá bán không được thấp hơn giá mua. VAT chỉ nhận 0, 5, 8 hoặc 10. |
| DM-03 | Mã số thuế gồm 10 hoặc 13 chữ số. Số điện thoại bắt đầu bằng 0, gồm 10–11 số. |
| DM-04 | Không ngừng dùng một kho khi kho còn hàng hoặc còn đơn mua/đơn bán chưa xong. Không ngừng giao dịch với nhà cung cấp còn đơn mua chưa xong, hay khách hàng còn đơn bán chưa xong (Nháp → Đã giao). |
| ND-01 | Khoá tài khoản, đổi vai trò hay đặt lại mật khẩu sẽ **đăng xuất người đó** khỏi mọi máy. |
| ND-02 | Quản trị không tự khoá mình và không tự bỏ quyền Quản trị của mình. |
| ND-03 | Phiên đăng nhập hết hạn sau 12 giờ. |

## 4. Làm việc trong môi trường dùng chung

- **Dữ liệu tự nhiên bị đổi?** Hãy xem **Nhật ký** trước khi báo bug, vì có thể đồng nghiệp vừa sửa.
- **Đặt tên dữ liệu test có dấu của mình**, ví dụ ghi chú đơn là `[An] test hạn mức`, để người khác biết mà không đụng vào.
- **Công cụ SQL:** người không phải Quản trị chạy trên **bản sao**, nên SELECT thoải mái, còn UPDATE/DELETE không được lưu. Mật khẩu trong bản sao bị che. Quản trị chạy thẳng trên dữ liệu thật, và mọi lệnh ghi của Quản trị đều được ghi nhật ký.
- **Bản lưu (Quản trị):** lưu trạng thái trước mỗi đợt test (ví dụ "trước sprint 12") để khôi phục khi cần. Khôi phục áp dụng cho **cả team**, phiên đăng nhập được giữ lại.

## 5. API (dùng với Postman)

Mọi API nằm dưới `/api/`, nhận và trả JSON. Trừ `POST /api/dang-nhap`, mọi API đều cần header `Authorization: Bearer <token>`.

| Nhóm | Endpoint |
|---|---|
| Tài khoản | `POST dang-nhap` · `POST dang-xuat` · `GET toi` · `PUT toi/mat-khau` |
| Người dùng | `GET nguoi-dung` · `POST nguoi-dung` · `PUT nguoi-dung/:id` |
| Cấu hình | `GET cau-hinh` · `PUT cau-hinh` |
| Danh mục | `GET/POST kho`, `GET/PUT kho/:id` · tương tự `nha-cung-cap`, `san-pham` · `GET san-pham/:id/the-kho` |
| Đơn mua | `GET don-mua` (lọc: `q, trang_thai, ncc_id, kho_id, tu_ngay, den_ngay, cho_toi_duyet=1, sap_xep, trang, per_page`) · `POST don-mua` · `GET/PUT don-mua/:so` · `POST don-mua/:so/gui-duyet \| duyet \| tu-choi \| huy \| nhan-hang` |
| Khách hàng | `GET/POST khach-hang` · `GET/PUT khach-hang/:id` |
| Đơn bán | `GET don-ban` (lọc: `q, trang_thai, khach_hang_id, kho_id, tu_ngay, den_ngay, cho_xuat_kho=1, cho_lap_hd=1, sap_xep, trang, per_page`) · `POST don-ban` · `GET/PUT don-ban/:so` · `POST don-ban/:so/xac-nhan \| huy \| xuat-kho \| hoa-don` |
| Hoá đơn | `GET hoa-don` (lọc: `q, trang_thai, khach_hang_id, tu_ngay, den_ngay`) · `GET hoa-don/:so` · `POST hoa-don/:so/huy` |
| Kế toán | `GET phieu-tien` (lọc: `q, loai, trang_thai, phuong_thuc, tu_ngay, den_ngay`) · `POST phieu-tien/thu` · `POST phieu-tien/chi` · `GET phieu-tien/:so` · `POST phieu-tien/:so/huy` · `PUT khoa-so` |
| Báo cáo | `GET bao-cao/cong-no-phai-thu?ngay=` · `GET bao-cao/cong-no-phai-tra?ncc_id=` · `GET bao-cao/lai-gop?tu_ngay&den_ngay&theo=san_pham\|khach_hang\|nhom` · `GET bao-cao/nhap-xuat-ton?tu_ngay&den_ngay&kho_id` |
| Kho | `GET ton-kho` · `GET phieu-kho` · `GET phieu-kho/:so` · `POST phieu-kho/chuyen-kho` · `POST phieu-kho/dieu-chinh` · `POST phieu-kho/:so/huy` |
| Khác | `GET tong-quan` · `GET nhat-ky` · `POST sql` |
| Quản trị | `GET/POST admin/ban-luu` · `POST admin/ban-luu/:ma/khoi-phuc` · `DELETE admin/ban-luu/:ma` · `POST admin/dat-lai` |

Ví dụ tạo đơn mua:

```http
POST /api/don-mua
Authorization: Bearer <token>
Content-Type: application/json

{ "ncc_id": 1, "kho_id": 1, "ngay_du_kien": "2026-12-20",
  "dong": [ { "san_pham_id": 2, "so_luong": 10 }, { "san_pham_id": 4, "so_luong": 5, "don_gia": 47000 } ] }
```

Ví dụ tạo đơn bán rồi xuất kho:

```http
POST /api/don-ban
{ "khach_hang_id": 1, "kho_id": 1, "dong": [ { "san_pham_id": 2, "so_luong": 10, "chiet_khau": 5 } ] }

POST /api/don-ban/SO-2026-0011/xuat-kho
{ "dong": [ { "dong_id": 31, "so_luong": 6 } ] }        ← dong_id lấy từ GET don-ban/:so
```

Ví dụ phiếu thu cho hai hoá đơn của cùng khách:

```http
POST /api/phieu-tien/thu
{ "khach_hang_id": 2, "phuong_thuc": "CHUYEN_KHOAN", "dien_giai": "KH-002 chuyển khoản",
  "phan_bo": [ { "hoa_don": "HD-2026-0002", "so_tien": 785000 }, { "hoa_don": "HD-2026-0007", "so_tien": 1000000 } ] }
```

Mã lỗi: `400` dữ liệu sai · `401` chưa đăng nhập hoặc hết phiên · `403` không có quyền hoặc vi phạm maker–checker/hạn mức · `404` không tìm thấy · `409` xung đột (trạng thái không cho phép, sai phiên bản, không đủ tồn, trùng mã).

## 6. Dành cho Quản trị: chế độ bug

**Mặc định chế độ bug TẮT** và hệ thống chạy đúng spec ở trên. Để luyện tìm bug, vào **Quản trị → Cấu hình → Bật chế độ bug**. Một dải hồng sẽ hiện trên đầu trang cho mọi người biết.
Chế độ bug chỉ ảnh hưởng các thao tác làm **sau khi bật**; dữ liệu đã có giữ nguyên.

<details>
<summary>Danh sách bug cài sẵn (đừng cho tester xem trước)</summary>

| # | Bug | Vi phạm | Gợi ý tái hiện |
|---|---|---|---|
| B1 | Người tạo tự duyệt được đơn của mình | PO-08 | `mua2` gửi duyệt rồi tự duyệt `PO-2026-0012` |
| B2 | Hạn mức so với tiền hàng **trước thuế** | PO-09 | `mua1` duyệt được `PO-2026-0010` (48tr + VAT = 52,8tr) |
| B3 | Thuế cả đơn tính theo VAT của **dòng đầu tiên** | PO-05 | Tạo đơn có dòng đầu là hàng pantry (8%), các dòng sau là hàng 10% |
| B4 | Nhận hàng vượt số còn lại | KHO-01 | Nhận 999 cho một dòng đặt 10 |
| B5 | Huỷ phiếu nhập **không trừ lại tồn kho** (nhưng vẫn trừ "đã nhận" trên đơn) | KHO-06, KHO-07 | Huỷ một phiếu NK, so tồn trước/sau; chạy mẫu SQL "Thẻ kho lệch tồn" |
| B6 | Chuyển kho không kiểm tồn kho đi → tồn âm | KHO-03 | Chuyển 99 máy huỷ tài liệu từ KHO-HN |
| B7 | Lọc đơn mua "đến ngày" bỏ mất chính ngày cuối | — | Lọc `tu_ngay = den_ngay = 2026-12-01` không ra `PO-2026-0008` |
| B8 | Cho lưu sản phẩm có giá bán thấp hơn giá mua | DM-02 | Sửa giá bán của một sản phẩm xuống dưới giá mua |
| B9 | Thuế đơn bán tính trên tiền **trước** chiết khấu | SO-03 | Tạo đơn 1 dòng chiết khấu 10%, so thuế với `thành tiền × VAT` |
| B10 | Huỷ phiếu xuất trả hàng về kho nhưng **không trừ "đã xuất"** trên đơn bán | KHO-06 | Xuất một phần một đơn, huỷ phiếu đó: đơn vẫn Giao một phần; chạy mẫu SQL "Đã xuất ≠ tổng phiếu xuất" |
| B11 | Hoá đơn lấy **giá bán hiện tại** của sản phẩm thay vì đơn giá đã chốt trên đơn | HD-01 | Sửa giá bán sản phẩm sau khi xuất kho, rồi lập hoá đơn `SO-2026-0003` |
| B12 | Chiết khấu **đúng bằng** 10% cũng bị bắt Quản trị xác nhận (dùng `>=`) | SO-05 | `ban1` tạo đơn chiết khấu 10% rồi xác nhận |
| B13 | Lập hoá đơn quên trừ phần đã lập → **lập trùng**, kể cả đơn đã Hoàn thành | HD-01 | Lập hoá đơn lần nữa cho `SO-2026-0001`; chạy mẫu SQL "Lập hoá đơn vượt số đã giao" |
| B14 | Vẫn tạo được đơn bán cho khách hàng **ngừng giao dịch** | SO-01 | Gọi API tạo đơn với `khach_hang_id: 10` (giao diện đã ẩn khách này) |
| B15 | Phiếu thu cho thu **vượt số còn nợ** của hoá đơn | KT-02 | Thu 9.999.999 đ cho `HD-2026-0004`; chạy mẫu SQL "Đã thu ≠ tổng phiếu thu" |
| B16 | Huỷ phiếu thu **không trả lại công nợ** cho hoá đơn | KT-05 | Lập rồi huỷ một phiếu thu, xem "Còn nợ" của hoá đơn |
| B17 | Tuổi nợ tính từ **ngày hoá đơn** thay vì hạn thanh toán | KT-10 | Báo cáo phải thu: `HD-2026-0004` còn trong hạn mà nằm ở cột quá hạn |
| B18 | Khoá sổ chặn lập nhưng **không chặn huỷ** chứng từ trong kỳ đã khoá | KT-09 | Khoá sổ đến 30/11/2026 rồi huỷ `CK-2026-0001` |
| B19 | Lãi gộp dùng **giá mua hiện tại** thay vì giá vốn lúc lập hoá đơn | KT-11 | Lãi gộp tháng 11 của `VPP-GIAY-A4-70`; hoặc sửa giá mua một sản phẩm đã bán rồi xem lại |
| B20 | Hạn mức công nợ **bỏ quên đơn đã xác nhận** chưa lập hoá đơn | KT-08 | `ban2` tạo đơn mới cho `KH-005` (đã có `SO-2026-0007` chưa lập hoá đơn) rồi xác nhận |

</details>

## 7. Cấu trúc file

```
thuc-hanh/erp/
  may-chu.js       server Node: phục vụ trang, API, bản lưu
  api.js           toàn bộ nghiệp vụ + dữ liệu mẫu (hàm napMau)
  index.html       giao diện (một trang, không cần build)
  du-lieu/erp.sql  cấu trúc bảng + danh mục gốc (giai đoạn 1)
  du-lieu/ban-hang.sql  phần Bán hàng; cũng dùng để nâng cấp dữ liệu cũ
  du-lieu/ke-toan.sql   phần Kế toán; cũng dùng để nâng cấp dữ liệu cũ
  du-lieu-chay/    dữ liệu thật khi chạy (gitignore)
tests/erp.spec.js  test tự động (npm test)
```

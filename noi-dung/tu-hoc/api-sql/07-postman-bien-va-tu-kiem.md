---
so: 7
title: Postman nâng cao — biến, nối request, để Postman tự kiểm
mota: Domain phòng khám thú y — Environment, biến, chuỗi tạo → xem → sửa → xoá, test tự động, và chạy một lần 7 bộ dữ liệu từ file CSV.
---

Domain bài này: **phòng khám thú y**. Chúng ta dùng Petstore — một API mẫu quản lý thú cưng — và coi mỗi con là **một hồ sơ bệnh nhân**: có tên, có trạng thái (`available` = còn chỗ khám, `pending` = đang chờ, `sold` = đã khám xong).

Đến giờ bạn bấm Send rồi tự nhìn kết quả. Bài này để Postman **tự nhìn hộ** — bước đầu của automation, mà chưa cần biết lập trình.

## 7.1 Environment và biến — đổi môi trường không phải sửa từng request

Ở dự án thật, cùng một bộ request phải chạy trên môi trường test, staging, rồi production. Gõ cứng địa chỉ vào từng request thì đổi môi trường là sửa tay hàng chục chỗ.

> ✅ **Làm ngay:**
>
> 1. Postman → **Environments** (cột trái) → **+** → đặt tên `Petstore`.
> 2. Thêm biến `base_url`, giá trị `https://petstore.swagger.io/v2`. **Save**.
> 3. Góc trên bên phải, chọn environment `Petstore`.
> 4. Tạo Collection `Phòng khám`. Từ giờ mọi URL bắt đầu bằng `{{base_url}}`.

`{{ten_bien}}` là cách Postman chèn giá trị biến. Đổi environment là cả collection trỏ sang chỗ khác.

## 7.2 Chuỗi request: tạo → xem → sửa → xoá → xem lại

Một luồng nghiệp vụ là một chuỗi request, request sau dùng kết quả của request trước. Ở đây: tạo hồ sơ, rồi xem/sửa/xoá **đúng hồ sơ vừa tạo**.

Để làm được, ta cần **một mã hồ sơ dùng chung** cho cả chuỗi. Ta tự đặt mã đó bằng một dòng script chạy **trước** khi gửi request đầu tiên.

> ✅ **Làm ngay — tạo 5 request trong collection `Phòng khám`:**
>
> **1. Tạo hồ sơ** — POST `{{base_url}}/pet`
>
> Tab **Scripts** → **Pre-request** (bản cũ: tab *Pre-request Script*), dán:
>
> ```js
> pm.collectionVariables.set("pet_id", Date.now());
> ```
>
> Tab **Body** → raw → JSON:
>
> ```json
> { "id": {{pet_id}}, "name": "Mun", "status": "available" }
> ```
>
> **2. Xem hồ sơ** — GET `{{base_url}}/pet/{{pet_id}}`
>
> **3. Cập nhật trạng thái** — PUT `{{base_url}}/pet`, body:
>
> ```json
> { "id": {{pet_id}}, "name": "Mun", "status": "sold" }
> ```
>
> **4. Xoá hồ sơ** — DELETE `{{base_url}}/pet/{{pet_id}}`
>
> **5. Xem lại sau khi xoá** — GET `{{base_url}}/pet/{{pet_id}}`
>
> Gửi lần lượt 1 → 5. Request 5 phải trả **404**.

`Date.now()` là số mili giây tính từ năm 1970 — mỗi lần chạy ra một số mới, nên mỗi lần bạn có một hồ sơ mới, không đụng hàng với người khác đang dùng chung site.

`Number(...)` trong test bên dưới vì biến Postman có thể được lưu dưới dạng chữ: so chữ `"1765..."` với số `1765...` sẽ ra "không bằng" dù trông giống hệt nhau.

Petstore là site dùng chung, thỉnh thoảng request 2 trả 404 ngay sau khi tạo. Gửi lại sau vài giây. Nếu ở dự án thật mà "tạo xong xem ngay không thấy, chờ chút mới thấy" thì đó là một hành vi đáng ghi lại để hỏi dev.

> 💡 **Vì sao không để server tự cấp mã?** Thử gửi request 1 mà bỏ trường `id`: Petstore tự cấp một mã dài 19 chữ số. Số đó **vượt giới hạn số nguyên mà JavaScript giữ chính xác được**, nên khi Postman lưu nó vào biến, mấy chữ số cuối bị làm tròn — request 2 sẽ gọi nhầm mã và nhận 404. Gặp lỗi "tạo được mà xem không thấy" với mã rất dài, hãy nghĩ tới chuyện này.

## 7.3 Để Postman tự kiểm — `pm.test`

Tab **Scripts** → **Post-response** (bản cũ: tab *Tests*) chạy **sau** khi nhận response. Mỗi `pm.test` là một câu hỏi đúng/sai, giống giáo viên chấm từng câu.

> ✅ **Làm ngay — thêm test cho từng request:**
>
> **Request 1 (Tạo):**
>
> ```js
> pm.test("Tạo hồ sơ thành công", () => {
>   pm.response.to.have.status(200);
> });
> pm.test("Lưu đúng tên", () => {
>   pm.expect(pm.response.json().name).to.eql("Mun");
> });
> ```
>
> **Request 2 (Xem):**
>
> ```js
> pm.test("Xem được đúng hồ sơ vừa tạo", () => {
>   pm.response.to.have.status(200);
>   pm.expect(pm.response.json().id).to.eql(Number(pm.collectionVariables.get("pet_id")));
> });
> ```
>
> **Request 3 (Sửa):** tự viết — kiểm status 200 và `status` trong response là `"sold"`.
>
> **Request 5 (Xem sau khi xoá):**
>
> ```js
> pm.test("Hồ sơ đã xoá thì không xem được nữa", () => {
>   pm.response.to.have.status(404);
> });
> ```
>
> Gửi lại cả chuỗi. Tab **Test Results** ở ô response hiện xanh/đỏ cho từng test.

### Lỗi hay gặp nhất: test không bao giờ đỏ

```js
// ❌ SAI — test này luôn xanh, kể cả khi API trả lỗi
pm.test("Phải từ chối dữ liệu sai", () => {
  if (pm.response.code === 200) {
    console.log("Đáng lẽ phải lỗi!");
  }
});

// ✅ ĐÚNG — dùng pm.expect hoặc pm.response.to… thì test mới đỏ khi sai
pm.test("Phải từ chối dữ liệu sai", () => {
  pm.expect(pm.response.code).to.be.oneOf([400, 422]);
});
```

`console.log` chỉ **ghi chú**, không làm test thất bại. Test chỉ đỏ khi có một lệnh **khẳng định** (`pm.expect…`, `pm.response.to…`) bị sai. Viết xong một test, hãy cố tình làm nó sai một lần (sửa `"Mun"` thành `"Mèo"`) để chắc nó **biết đỏ**.

## 7.4 Chạy cả chuỗi bằng một nút

> ✅ **Làm ngay:** chuột phải collection `Phòng khám` → **Run collection** → **Run**. Postman chạy 5 request theo thứ tự và báo bao nhiêu test xanh, bao nhiêu đỏ.

Đây là **regression test** đầu tiên của bạn: mỗi lần dev sửa API, bấm một nút là biết luồng chính còn chạy đúng không.

## 7.5 Một request, nhiều bộ dữ liệu — chạy theo file CSV

Thay vì tạo 7 request cho 7 bộ dữ liệu, ta tạo **một** request và cho nó đọc lần lượt từng dòng của file CSV.

File [thu-cung.csv](../du-lieu/thu-cung.csv) có 7 dòng — 3 dòng hợp lệ, 4 dòng sai:

| ten | trang_thai | ma_mong_doi | ghi_chu |
|---|---|---|---|
| Mun | available | 200 | Hợp lệ |
| Bông | pending | 200 | Hợp lệ |
| Vàng | sold | 200 | Hợp lệ |
| *(rỗng)* | available | 400 | Tên rỗng phải bị từ chối |
| Mít | khongtontai | 400 | Trạng thái ngoài danh sách phải bị từ chối |
| `<script>…` | available | 400 | Tên chứa mã script phải bị từ chối |
| AAA…(300 ký tự) | available | 400 | Tên 300 ký tự phải bị từ chối |

> ✅ **Làm ngay:**
>
> 1. Tạo collection mới `Phòng khám — dữ liệu`, thêm một request POST `{{base_url}}/pet`.
> 2. Pre-request: `pm.collectionVariables.set("pet_id", Date.now());`
> 3. Body — tên cột trong CSV dùng như biến:
>
> ```json
> { "id": {{pet_id}}, "name": "{{ten}}", "status": "{{trang_thai}}" }
> ```
>
> 4. Post-response:
>
> ```js
> pm.test(pm.iterationData.get("ghi_chu"), () => {
>   pm.response.to.have.status(Number(pm.iterationData.get("ma_mong_doi")));
> });
> ```
>
> 5. **Run collection** → mục **Data** → chọn file `thu-cung.csv` → **Run**. Postman chạy 7 lượt, mỗi lượt một dòng.

<details>
<summary>Kết quả (kiểm tra 12/2026)</summary>

3 dòng hợp lệ **xanh**. 4 dòng sai **đỏ** — Petstore trả **200** cho tất cả: nhận tên rỗng, nhận trạng thái không có trong danh sách, nhận mã script, nhận tên 300 ký tự.

Đó là **4 bug** tìm được trong một lần bấm. Thêm case mới chỉ cần thêm một dòng vào CSV, không phải tạo request mới.

Một bug nữa nếu bạn thử: GET `{{base_url}}/pet/abc` (mã là chữ) trả **404** kèm nội dung `java.lang.NumberFormatException…`. Hai vấn đề: mã sai định dạng phải là **400**, và thông báo lỗi **lộ chi tiết kỹ thuật bên trong** (server viết bằng Java, hàm nào bị lỗi) — thông tin kẻ tấn công rất thích.
</details>

> 💡 Gói Postman miễn phí giới hạn số lần chạy collection mỗi tháng. Chạy có chủ đích, đừng bấm Run liên tục để "xem thử".

## 7.6 Một nguyên tắc khi test API công khai

Petstore, Restful-Booker là site luyện tập dùng chung. Đừng chạy collection hàng trăm lượt liên tục hay "thử tải" lên chúng — đó là việc của load test, chỉ làm trên hệ thống **của mình** và khi được phép.

## Bạn đã qua bài này nếu…

- Dùng environment và biến thay cho địa chỉ gõ cứng.
- Nối được một chuỗi request dùng chung một mã.
- Viết được `pm.test` biết đỏ khi sai, và kiểm lại bằng cách cố tình làm sai.
- Chạy được một request với nhiều bộ dữ liệu từ file CSV.

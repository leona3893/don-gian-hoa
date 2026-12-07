---
so: 1
title: Đọc API ngay trong trình duyệt bằng F12
mota: Domain cửa hàng — mở tab Network, đọc method, URL, status code, JSON, và so dữ liệu API với thứ màn hình hiển thị.
---

Domain bài này: **cửa hàng bán dụng cụ** — [practicesoftwaretesting.com](https://practicesoftwaretesting.com). Đây là web được làm riêng cho tester luyện tập.

## 1.1 Bật kính nhìn API

1. Mở [practicesoftwaretesting.com](https://practicesoftwaretesting.com).
2. Bấm **F12** → tab **Network**.
3. Bấm nút lọc **Fetch/XHR** — chỉ giữ lại các lời gọi API, bỏ ảnh, CSS, font.
4. Tải lại trang (F5).

Bạn sẽ thấy vài dòng, trong đó có một dòng tên bắt đầu bằng `products?page=1`. Bấm vào nó.

## 1.2 Một lời gọi API gồm những gì

Bấm vào dòng `products?page=1`, bên phải hiện các tab. Bạn chỉ cần 3 tab:

| Tab | Đọc gì ở đó |
|---|---|
| **Headers** | *Request URL* (gọi tới đâu), *Request Method* (GET, POST…), *Status Code* (kết quả ra sao) |
| **Payload** | Dữ liệu gửi đi — chỉ có khi gửi form, đăng nhập… |
| **Response** (hoặc **Preview**) | Dữ liệu server trả về, thường là JSON. **Preview** hiển thị dạng cây, dễ đọc hơn |

### Đọc URL

```
https://api.practicesoftwaretesting.com/products?page=1
└────────── địa chỉ server ──────────┘└─ đường dẫn ─┘└ query ┘
```

- **Đường dẫn** (`/products`) — muốn lấy cái gì.
- **Query** (phần sau dấu `?`) — điều kiện lọc: trang mấy, sắp xếp thế nào, tìm từ gì. Nhiều điều kiện nối nhau bằng `&`.

### Đọc method

| Method | Ý nghĩa | Ví dụ trên trang này |
|---|---|---|
| GET | Lấy dữ liệu về xem | Tải danh sách sản phẩm |
| POST | Gửi dữ liệu để tạo mới / xử lý | Đăng nhập, thêm vào giỏ |
| PUT / PATCH | Sửa dữ liệu đã có | Sửa thông tin tài khoản |
| DELETE | Xoá | Bỏ sản phẩm khỏi giỏ |

### Đọc status code — chỉ cần nhớ 4 nhóm

| Mã | Nghĩa | Thường là lỗi của |
|---|---|---|
| **2xx** (200, 201, 204) | Thành công | — |
| **400, 422** | Dữ liệu gửi lên sai: thiếu trường, sai định dạng | Bên gửi — hoặc bug nếu dữ liệu đúng mà vẫn bị từ chối |
| **401 / 403** | Chưa đăng nhập / đăng nhập rồi nhưng không có quyền | Bên gửi |
| **404** | Không tìm thấy | Bên gửi, hoặc dữ liệu đã bị xoá |
| **5xx** (500, 502…) | Server hỏng | **Gần như chắc chắn là bug** |

### Đọc JSON

Mở tab **Preview** của `products?page=1`. Bạn sẽ thấy đại ý:

```json
{
  "current_page": 1,
  "data": [
    { "name": "Combination Pliers", "price": 14.15, "in_stock": true, … },
    …
  ],
  "per_page": 9,
  "total": 58
}
```

- `{ }` là **một vật** có nhiều thuộc tính.
- `[ ]` là **một danh sách**.
- `"…"` là chữ, `14.15` là số, `true/false` là đúng/sai, `null` là không có giá trị.

> 💡 Số liệu cụ thể (tên, giá, tổng số sản phẩm) có thể khác khi bạn làm — site luyện tập thỉnh thoảng làm mới dữ liệu. Hãy đọc số trên máy bạn, đừng chép số trong bài.

## 1.3 Kỹ năng quan trọng nhất: so màn hình với API

Đây là việc bạn sẽ làm mỗi ngày khi có bug "hiển thị sai":

1. Nhìn màn hình: tên, giá, trạng thái còn hàng của sản phẩm đầu tiên.
2. Nhìn response: phần tử đầu tiên trong `data`.
3. So từng trường. Khớp hết → giao diện đúng với API. Lệch → bug giao diện (hoặc giao diện đang đọc nhầm trường).

> ✅ **Làm ngay — bảng hành trình mua hàng.** Kẻ một bảng 5 cột: *Thao tác · Method · Đường dẫn · Status · Trường quan trọng trong response*. Làm lần lượt và điền mỗi thao tác một dòng:
>
> 1. Tải trang chủ
> 2. Gõ một từ vào ô tìm kiếm (ví dụ `pliers`) rồi tìm
> 3. Chọn một danh mục ở cột lọc bên trái
> 4. Đổi cách sắp xếp (theo giá)
> 5. Bấm vào một sản phẩm để xem chi tiết
> 6. Thêm sản phẩm vào giỏ
>
> Với bước 2, 3, 4: nhìn **query** trên URL thay đổi thế nào. Bạn sẽ hiểu bộ lọc trên màn hình được gửi lên server ra sao.

<details>
<summary>Gợi ý đối chiếu</summary>

- Tải trang chủ là `GET /products?page=1`, status 200.
- Tìm kiếm thường gọi một đường dẫn có chữ `search` kèm query chứa từ bạn gõ.
- Lọc và sắp xếp không đổi đường dẫn, chỉ thêm hoặc đổi **query**.
- Xem chi tiết là `GET /products/<id>` — `id` là chuỗi ký tự dài, đổi mỗi lần site làm mới dữ liệu.
- Thêm vào giỏ là một lời gọi **POST** (tạo giỏ hoặc thêm dòng vào giỏ), status 2xx.

Ghi thiếu một bước cũng không sao. Mục tiêu là quen mắt: mỗi thao tác trên màn hình ứng với một hoặc vài lời gọi API.
</details>

> ✅ **Làm ngay — so dữ liệu.** Chọn 3 sản phẩm bất kỳ trên trang chủ. Với mỗi cái, so **tên, giá, còn hàng hay không** trên màn hình với response. Ghi lại nếu có chỗ lệch.

## 1.4 Đăng nhập sai thì API trả gì?

1. Bấm **Sign in** ở góc trên.
2. Giữ F12 → Network mở. Đăng nhập bằng email `customer@practicesoftwaretesting.com` và mật khẩu **sai** bất kỳ.
3. Tìm lời gọi có chữ `login`. Xem method, status, response.
4. Làm lại với mật khẩu đúng: `welcome01` (tài khoản demo công khai của site).

<details>
<summary>Đáp án</summary>

| | Mật khẩu sai | Mật khẩu đúng |
|---|---|---|
| Method | POST | POST |
| Status | **401** | **200** |
| Response | `{"error":"Unauthorized"}` | có trường `access_token` — một chuỗi rất dài |

Câu hỏi để nghĩ: thông báo lỗi trên màn hình có khớp với response không? Màn hình có nói lộ "email không tồn tại" hay "sai mật khẩu" không? Một hệ thống cẩn thận sẽ **không** cho biết cái nào sai, để kẻ xấu không dò được email nào đã đăng ký.
</details>

> ⚠️ `access_token` là **chìa khoá đăng nhập**. Ai có nó là đăng nhập được thay bạn cho tới khi nó hết hạn. Đừng dán token của hệ thống thật vào bug report hay chat.

## 1.5 Một mẹo chuẩn bị cho bài sau

Chuột phải vào một dòng trong Network → **Copy** → **Copy as cURL (bash)**. Dán ra Notepad xem thử: đó là toàn bộ lời gọi API — địa chỉ, method, header, dữ liệu — gói trong một dòng lệnh. Bài 2 sẽ dán nó vào Postman.

## Bạn đã qua bài này nếu…

- Mở Network, lọc Fetch/XHR, tìm được lời gọi API ứng với một thao tác trên màn hình.
- Đọc được method, URL, query, status code và response JSON.
- So được dữ liệu màn hình với response và nói được "khớp" hay "lệch ở trường nào".

/**
 * Nhận phản hồi từ ô "Bài này có dễ hiểu không?" (phan-hoi.js) và ghi vào Google Sheet.
 *
 * Cài một lần:
 *  1. Tạo Google Sheet mới, đặt tên tuỳ ý (vd "Phản hồi IT nói tiếng người").
 *  2. Trong Sheet: Tiện ích mở rộng → Apps Script. Xoá code mẫu, dán toàn bộ file này, bấm Lưu.
 *  3. Bấm Triển khai → Tùy chọn triển khai mới → bánh răng → Ứng dụng web:
 *       - Thực thi với tư cách: Tôi
 *       - Người có quyền truy cập: Bất kỳ ai
 *     Bấm Triển khai, cấp quyền khi Google hỏi.
 *  4. Chép URL Ứng dụng web (đuôi /exec), dán vào PHAN_HOI_URL trong build.mjs, chạy `npm run build`.
 *
 * Sửa file này sau khi đã triển khai: phải vào Triển khai → Quản lý các bản triển khai → sửa →
 * Phiên bản: "Phiên bản mới". Chỉ bấm Lưu thì URL /exec vẫn chạy code cũ.
 *
 * Mỗi lần bấm thành một dòng: Thời gian | Trang | Loại | Nội dung
 *   Loại = co (👍) · khong (👎) · gop-y (ô chữ gõ thêm, nội dung bắt đầu bằng [👍] hoặc [👎])
 */

const TEN_SHEET = 'Phản hồi';
const LOAI_HOP_LE = ['co', 'khong', 'gop-y'];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const loai = String(d.loai || '');
    const trang = String(d.trang || '').slice(0, 200);
    if (!LOAI_HOP_LE.includes(loai) || !trang.startsWith('/')) return traVe('bo-qua');

    const noiDung = String(d.noiDung || '').slice(0, 1000);
    sheet().appendRow([new Date(), anToan(trang), loai, anToan(noiDung)]);
    return traVe('ok');
  } catch (err) {
    return traVe('loi');
  }
}

// Mở URL /exec trên trình duyệt để kiểm tra script đã chạy chưa.
function doGet() {
  return traVe('Đang chạy. Phản hồi được ghi vào sheet "' + TEN_SHEET + '".');
}

function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TEN_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TEN_SHEET);
    sh.appendRow(['Thời gian', 'Trang', 'Loại', 'Nội dung']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Ai cũng gửi được vào đây, nên chữ bắt đầu bằng = + - @ phải được thêm dấu ' phía trước
// để Sheet coi là chữ, không chạy như công thức.
function anToan(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function traVe(s) {
  return ContentService.createTextOutput(s);
}

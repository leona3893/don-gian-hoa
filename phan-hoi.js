// Ô "Bài này có dễ hiểu không?" cuối mỗi bài. Gửi về Google Apps Script, script ghi
// vào Google Sheet (mã script: noi-dung/apps-script/phan-hoi.gs).
// build.mjs chỉ chèn ô này khi PHAN_HOI_URL trong build.mjs đã được điền.
//
// Gửi kiểu no-cors + text/plain: Apps Script không trả header CORS, nên trình duyệt
// không cho đọc phản hồi. Không đọc được thì cũng không cần — người đọc bấm là coi như xong.

const GOP_Y_TOI_DA = 1000;

for (const el of document.querySelectorAll('.phan-hoi[data-url]')) {
  const gui = (loai, noiDung = '') => fetch(el.dataset.url, {
    method: 'POST',
    mode: 'no-cors',
    keepalive: true,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ trang: location.pathname, loai, noiDung })
  }).catch(() => {});

  const hoi = el.querySelector('.ph-hoi');
  const form = el.querySelector('.ph-form');
  const o = form.querySelector('textarea');

  hoi.addEventListener('click', e => {
    const b = e.target.closest('button[data-loai]');
    if (!b) return;
    const loai = b.dataset.loai;
    gui(loai);
    el.dataset.da = loai;
    form.querySelector('label span').textContent = loai === 'khong'
      ? 'Chỗ nào làm bạn khựng lại?'
      : 'Có gì muốn thêm, hay muốn đọc thuật ngữ nào tiếp?';
    form.hidden = false;
    o.focus();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const noiDung = o.value.trim().slice(0, GOP_Y_TOI_DA);
    if (!noiDung) return o.focus();
    gui('gop-y', `[${el.dataset.da === 'khong' ? '👎' : '👍'}] ${noiDung}`);
    el.dataset.da = 'gop-y';
    form.hidden = true;
  });
}

// Dùng chung cho trang cửa hàng và trang Công cụ SQL.
// Quyết định trang đang chạy kiểu nào:
//   • "may-chu"     — mở qua node thuc-hanh/may-chu.js → gọi thẳng server thật.
//   • "trinh-duyet" — mở trên web → bật service worker làm máy chủ giả.
// window.ketNoi là một Promise; await nó xong mới được gọi API.
(function () {
  const GOC = new URL('./', document.currentScript.src).href;   // .../thuc-hanh/
  window.GOC_THUC_HANH = GOC;

  const doiDieuKhien = (reg, ms) => new Promise(ok => {
    if (navigator.serviceWorker.controller) return ok(true);
    const xong = () => ok(!!navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', xong, { once: true });
    if (reg.active) reg.active.postMessage('claim');
    setTimeout(xong, ms);
  });

  window.ketNoi = (async () => {
    const cheDo = (await (await fetch(GOC + 'che-do.json', { cache: 'no-store' })).json()).che_do;
    if (cheDo === 'may-chu') return cheDo;
    if (!('serviceWorker' in navigator)) {
      throw new Error('Trình duyệt này không cho chạy máy chủ giả (service worker). Thử Chrome hoặc Edge, và đừng dùng cửa sổ ẩn danh của Firefox.');
    }
    const reg = await navigator.serviceWorker.register(GOC + 'sw.js', { scope: GOC });
    await navigator.serviceWorker.ready;
    // Mở bằng Ctrl+F5 thì trang không được service worker điều khiển → xin lại, không được thì tải lại thường.
    if (!(await doiDieuKhien(reg, 2000))) {
      if (sessionStorage.getItem('th-da-tai-lai')) throw new Error('Máy chủ giả chưa nhận trang này. Đóng tab rồi mở lại link.');
      sessionStorage.setItem('th-da-tai-lai', '1');
      location.reload();
      await new Promise(() => {});
    }
    sessionStorage.removeItem('th-da-tai-lai');
    return cheDo;
  })();
})();

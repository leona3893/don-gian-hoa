// Sơ đồ động trên trang thuật ngữ. build.mjs chèn <div class="so-do" data-so-do="..."> vào
// trang nào có `soDo` trong chi-tiet.js, kèm thẻ script trỏ tới file này.
//
// Cách chạy: mỗi sơ đồ là một danh sách "khung hình" (snapshot). Vẽ khung hình thứ i là
// vẽ lại toàn bộ từ dữ liệu, nên nút ▶, nút "Từng bước" và chế độ giảm chuyển động
// đều chỉ là đi tới khung hình khác — không có trạng thái nào bị lệch.

const giamChuyenDong = matchMedia('(prefers-reduced-motion: reduce)');
const NHIP = 1150; // ms giữa hai khung hình khi tự chạy

const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── JOIN ──
// Cùng ví dụ với phần code của trang: đơn đã thanh toán nhưng chưa có vận đơn.
const DON = [
  { id: 1, ma: 'DH-1024' },
  { id: 2, ma: 'DH-1025' },
  { id: 3, ma: 'DH-1026' },
  { id: 4, ma: 'DH-1027' }
];
const VAN_DON = [
  { id: 'V-01', don: 1 },
  { id: 'V-02', don: 3 },
  { id: 'V-03', don: 4 }
];

const CHE_DO = {
  inner: {
    nhan: 'JOIN',
    sql: `SELECT d.ma_don, v.id
FROM don_hang d
<b>JOIN</b> van_don v ON v.don_id = d.id;`
  },
  left: {
    nhan: 'LEFT JOIN',
    sql: `SELECT d.ma_don, v.id
FROM don_hang d
<b>LEFT JOIN</b> van_don v ON v.don_id = d.id;`
  },
  loc: {
    nhan: 'LEFT JOIN + lọc NULL',
    sql: `SELECT d.ma_don, v.id
FROM don_hang d
<b>LEFT JOIN</b> van_don v ON v.don_id = d.id
<b>WHERE v.id IS NULL</b>;`
  }
};

// Danh sách khung hình cho một chế độ.
function khungJoin(cheDo) {
  const ds = [];
  const ketQua = [];     // các dòng đã ra kết quả
  const bo = new Set();  // id đơn bị INNER JOIN bỏ mất
  const chup = (o) => ds.push({ ketQua: ketQua.map(r => ({ ...r, moi: false })), bo: new Set(bo), ...o });

  chup({ cap: 'Hai bảng nối với nhau qua <code>v.don_id = d.id</code>. Bấm ▶ để xem database ghép từng dòng.' });

  for (const d of DON) {
    const khop = VAN_DON.filter(v => v.don === d.id);
    chup({ xet: d.id, cap: `Xét đơn <b>${d.ma}</b> (id = ${d.id}): tìm vận đơn có <code>don_id = ${d.id}</code>…` });
    if (khop.length) {
      for (const v of khop) ketQua.push({ ma: d.ma, vd: v.id });
      chup({ xet: d.id, khop: khop.map(v => v.id), moi: khop.length,
        cap: `Thấy <b>${khop.map(v => v.id).join(', ')}</b> → ghép thành một dòng kết quả.` });
    } else if (cheDo === 'inner') {
      bo.add(d.id);
      chup({ xet: d.id, lech: true,
        cap: `Không có vận đơn nào khớp → <b>JOIN bỏ luôn đơn ${d.ma}</b>. Không báo lỗi, không cảnh báo gì.` });
    } else {
      ketQua.push({ ma: d.ma, vd: null });
      chup({ xet: d.id, lech: true, moi: 1,
        cap: `Không có vận đơn nào khớp → LEFT JOIN <b>vẫn giữ đơn ${d.ma}</b>, cột vận đơn để trống (<code>NULL</code>).` });
    }
  }

  if (cheDo === 'inner') {
    chup({ cap: `Kết quả ${ketQua.length} dòng. <b>DH-1025 đã biến mất</b> — chỉ nhìn kết quả thì bạn không biết nó từng tồn tại.` });
  } else if (cheDo === 'left') {
    chup({ cap: `Kết quả ${ketQua.length} dòng, đủ mọi đơn. Dòng có <code>NULL</code> chính là đơn chưa có vận đơn.` });
  } else {
    chup({ loc: true, cap: 'Lọc <code>WHERE v.id IS NULL</code>: chỉ còn những dòng không khớp.' });
    chup({ loc: true, xong: true, cap: `Còn đúng <b>DH-1025</b>: đơn đã thanh toán mà chưa có vận đơn. <b>Đây là bug cần báo.</b>` });
  }
  // Đánh dấu dòng vừa thêm ở mỗi khung để chỉ dòng đó có hiệu ứng hiện ra.
  for (const k of ds) if (k.moi) k.ketQua.slice(-k.moi).forEach(r => { r.moi = true; });
  return ds;
}

function bang(ten, cot, dong) {
  return `<table class="sd-bang"><caption>${ten}</caption>
    <thead><tr>${cot.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
    <tbody>${dong}</tbody></table>`;
}

function veJoin(el, cheDo, k) {
  const daLoc = r => k.loc && r.vd !== null;
  el.querySelector('.sd-don').innerHTML = bang('don_hang <small>d</small>', ['id', 'ma_don'],
    DON.map(d => {
      const cls = [k.xet === d.id && 'dang-xet', k.xet === d.id && k.lech && 'lech', k.bo.has(d.id) && 'bi-bo'].filter(Boolean).join(' ');
      return `<tr class="${cls}"><td class="sd-khoa">${d.id}</td><td>${d.ma}</td></tr>`;
    }).join(''));
  el.querySelector('.sd-vd').innerHTML = bang('van_don <small>v</small>', ['id', 'don_id'],
    VAN_DON.map(v => `<tr class="${k.khop?.includes(v.id) ? 'khop' : ''}"><td>${v.id}</td><td class="sd-khoa">${v.don}</td></tr>`).join(''));

  const dong = k.ketQua.map(r => {
    const cls = [r.moi && 'moi', r.vd === null && 'rong', daLoc(r) && 'bi-loc', k.xong && r.vd === null && 'bug'].filter(Boolean).join(' ');
    return `<tr class="${cls}"><td>${r.ma}</td><td>${r.vd === null ? '<span class="sd-null">NULL</span>' : r.vd}</td></tr>`;
  }).join('') || '<tr class="sd-trong"><td colspan="2">chưa có dòng nào</td></tr>';
  const soDong = k.ketQua.filter(r => !daLoc(r)).length;
  el.querySelector('.sd-kq').innerHTML = bang(`Kết quả <small>${soDong} dòng</small>`, ['ma_don', 'v.id'], dong);
  el.querySelector('.sd-cap').innerHTML = k.cap;
}

function joinWidget(el) {
  el.innerHTML = `
    <div class="sd-dau"><h4>👀 Xem database ghép bảng</h4>
      <div class="sd-tab" role="group" aria-label="Loại JOIN">${Object.entries(CHE_DO).map(([key, c]) =>
        `<button type="button" data-che-do="${key}">${esc(c.nhan)}</button>`).join('')}</div></div>
    <pre class="code sd-sql"></pre>
    <div class="sd-san">
      <div class="sd-don"></div><div class="sd-noi" aria-hidden="true">⟷</div><div class="sd-vd"></div>
      <div class="sd-mui" aria-hidden="true">→</div><div class="sd-kq"></div>
    </div>
    <p class="sd-cap" aria-live="polite"></p>
    <div class="sd-nut">
      <button type="button" class="sd-chay">▶ Chạy</button>
      <button type="button" class="sd-buoc">Từng bước ⏭</button>
      <span class="sd-dem"></span>
    </div>`;

  let cheDo = 'inner', ds, i = 0, hen = null;
  const dung = () => { clearTimeout(hen); hen = null; el.querySelector('.sd-chay').textContent = '▶ Chạy'; };
  const ve = () => {
    veJoin(el, cheDo, ds[i]);
    el.querySelector('.sd-dem').textContent = `Bước ${i + 1}/${ds.length}`;
    el.querySelector('.sd-buoc').disabled = i === ds.length - 1;
  };
  const chon = key => {
    dung();
    cheDo = key; ds = khungJoin(key); i = 0;
    el.querySelector('.sd-sql').innerHTML = CHE_DO[key].sql;
    el.querySelectorAll('.sd-tab button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cheDo === key)));
    ve();
  };
  const tuChay = () => {
    if (i >= ds.length - 1) return dung();
    i++; ve();
    hen = setTimeout(tuChay, NHIP);
  };

  el.querySelector('.sd-tab').addEventListener('click', e => {
    const b = e.target.closest('button'); if (b) chon(b.dataset.cheDo);
  });
  el.querySelector('.sd-chay').addEventListener('click', () => {
    if (hen) return dung();
    // Người đã tắt hiệu ứng chuyển động: nhảy thẳng tới kết quả, muốn xem kỹ thì bấm "Từng bước".
    if (giamChuyenDong.matches) { i = ds.length - 1; return ve(); }
    i = 0; ve();
    el.querySelector('.sd-chay').textContent = '⏸ Dừng';
    hen = setTimeout(tuChay, NHIP);
  });
  el.querySelector('.sd-buoc').addEventListener('click', () => {
    dung();
    if (i < ds.length - 1) { i++; ve(); }
  });

  chon('inner');
}

const SO_DO = { join: joinWidget };
for (const el of document.querySelectorAll('.so-do[data-so-do]')) SO_DO[el.dataset.soDo]?.(el);

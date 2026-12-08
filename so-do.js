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
}

// ── Khung trình chiếu dùng chung: tab chế độ, ▶ Chạy, Từng bước, chú thích ──
// cheDo: { key: { nhan, khung: () => [khung hình…] } }. ve(el, khung, key) vẽ phần riêng của sơ đồ.
function trinhChieu(el, { tieuDe, cheDo, san, ve }) {
  const keys = Object.keys(cheDo);
  el.innerHTML = `
    <div class="sd-dau"><h4>${tieuDe}</h4>${keys.length > 1 ? `
      <div class="sd-tab" role="group" aria-label="Chọn tình huống">${keys.map(key =>
        `<button type="button" data-che-do="${key}">${esc(cheDo[key].nhan)}</button>`).join('')}</div>` : ''}</div>
    ${san}
    <p class="sd-cap" aria-live="polite"></p>
    <div class="sd-nut">
      <button type="button" class="sd-chay">▶ Chạy</button>
      <button type="button" class="sd-buoc">Từng bước ⏭</button>
      <span class="sd-dem"></span>
    </div>`;

  const nutChay = el.querySelector('.sd-chay'), nutBuoc = el.querySelector('.sd-buoc');
  let key, ds, i = 0, hen = null;
  const dung = () => { clearTimeout(hen); hen = null; nutChay.textContent = '▶ Chạy'; };
  const hien = () => {
    ve(el, ds[i], key);
    el.querySelector('.sd-cap').innerHTML = ds[i].cap;
    el.querySelector('.sd-dem').textContent = `Bước ${i + 1}/${ds.length}`;
    nutBuoc.disabled = i === ds.length - 1;
  };
  const chon = k => {
    dung();
    key = k; ds = cheDo[k].khung(); i = 0;
    el.querySelectorAll('.sd-tab button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cheDo === k)));
    hien();
  };
  const tuChay = () => {
    if (i >= ds.length - 1) return dung();
    i++; hien();
    hen = setTimeout(tuChay, NHIP);
  };

  el.querySelector('.sd-tab')?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (b) chon(b.dataset.cheDo);
  });
  nutChay.addEventListener('click', () => {
    if (hen) return dung();
    // Người đã tắt hiệu ứng chuyển động: nhảy thẳng tới kết quả, muốn xem kỹ thì bấm "Từng bước".
    if (giamChuyenDong.matches) { i = ds.length - 1; return hien(); }
    i = 0; hien();
    nutChay.textContent = '⏸ Dừng';
    hen = setTimeout(tuChay, NHIP);
  });
  nutBuoc.addEventListener('click', () => {
    dung();
    if (i < ds.length - 1) { i++; hien(); }
  });

  chon(keys[0]);
}

const joinWidget = el => trinhChieu(el, {
  tieuDe: '👀 Xem database ghép bảng',
  cheDo: Object.fromEntries(Object.entries(CHE_DO).map(([key, c]) => [key, { nhan: c.nhan, khung: () => khungJoin(key) }])),
  san: `<pre class="code sd-sql"></pre>
    <div class="sd-san">
      <div class="sd-don"></div><div class="sd-noi" aria-hidden="true">⟷</div><div class="sd-vd"></div>
      <div class="sd-mui" aria-hidden="true">→</div><div class="sd-kq"></div>
    </div>`,
  ve: (el, k, key) => { el.querySelector('.sd-sql').innerHTML = CHE_DO[key].sql; veJoin(el, key, k); }
});

// ── Git: Branch và Merge ──
// Đồ thị commit vẽ bằng SVG. Cột = thứ tự thời gian, làn 0 = main, làn 1 = nhánh.
// Cùng ví dụ với trang Branch/Merge: nhánh them-nut-danh-gia.
const NHANH = 'them-nut-danh-gia';

// Mô hình repo tối giản. anh() chụp một khung hình và đánh dấu thứ gì mới so với khung trước,
// để chỉ thứ đó có hiệu ứng.
function taoRepo() {
  const r = { commits: [], refs: {}, head: 'main', cho: null };
  let truoc = null;
  r.commit = (id, msg, col, lan, cha, them) => { r.commits.push({ id, msg, col, lan, cha, them }); };
  r.anh = o => {
    const k = structuredClone({ commits: r.commits, refs: r.refs, head: r.head, cho: r.cho });
    k.cmMoi = k.commits.filter(c => truoc && !truoc.commits.some(t => t.id === c.id)).map(c => c.id);
    k.refMoi = Object.keys(k.refs).filter(n => truoc && truoc.refs[n] !== k.refs[n]);
    truoc = k;
    return Object.assign(k, o);
  };
  return r;
}

const COT = 70, X0 = 30, Y_LAN = [78, 142];

function veDoThi(k) {
  const tim = id => k.commits.find(c => c.id === id) || (k.cho?.id === id ? k.cho : null);
  const xy = c => [X0 + c.col * COT, Y_LAN[c.lan]];
  const tatCa = [...k.commits, ...(k.cho ? [{ ...k.cho, cho: true }] : [])];

  const canh = tatCa.flatMap(c => c.cha.map(id => {
    const [x1, y1] = xy(tim(id)), [x2, y2] = xy(c);
    const d = y1 === y2 ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${x1 + COT * .6} ${y1} ${x2 - COT * .6} ${y2} ${x2} ${y2}`;
    const cls = ['sd-canh', `lan${Math.max(tim(id).lan, c.lan)}`, c.cho && 'cho', k.cmMoi.includes(c.id) && 'moi'].filter(Boolean).join(' ');
    return `<path class="${cls}" d="${d}" pathLength="1"/>`;
  })).join('');

  const nut = tatCa.map(c => {
    const [x, y] = xy(c);
    const cls = ['sd-cm', `lan${c.lan}`, c.cho && 'cho', k.cmMoi.includes(c.id) && 'moi'].filter(Boolean).join(' ');
    const yMsg = c.lan === 0 ? y - 22 : y + 28;
    return `<g class="${cls}" data-commit="${c.id}"><circle cx="${x}" cy="${y}" r="14"/><text x="${x}" y="${y}">${c.cho ? '?' : c.id}</text>
      <text class="sd-msg" x="${x}" y="${yMsg}">${esc(c.msg)}</text></g>`;
  }).join('');

  // Nhãn main nằm trên cùng; nhãn nhánh nằm dưới commit nó trỏ tới.
  const nhan = Object.entries(k.refs).map(([ten, id]) => {
    const c = tim(id), [x, y] = xy(c);
    const chu = (k.head === ten ? '* ' : '') + ten;
    const w = chu.length * 7.2 + 14;
    const yNhan = ten === 'main' ? 14 : c.lan === 0 ? y + 22 : y + 40;
    const cls = ['sd-ref', ten === 'main' ? 'main' : 'nhanh', k.head === ten && 'head', k.refMoi.includes(ten) && 'moi'].filter(Boolean).join(' ');
    return `<g class="${cls}" data-ref="${ten}" data-tro="${id}"><rect x="${x - w / 2}" y="${yNhan}" width="${w}" height="20" rx="10"/><text x="${x}" y="${yNhan + 10}">${esc(chu)}</text></g>`;
  }).join('');

  const moTa = Object.entries(k.refs).map(([ten, id]) => `${ten} ở ${id}`).join(', ') + `, đang đứng ở ${k.head}`;
  return `<svg viewBox="0 0 420 206" role="img" aria-label="Đồ thị commit: ${esc(moTa)}">${canh}${nut}${nhan}</svg>`;
}

// Các commit mà HEAD "nhìn thấy": tổ tiên của commit HEAD đang trỏ tới, theo thứ tự thời gian.
function tinhNang(k) {
  const thay = new Set(), hang = [k.refs[k.head]];
  while (hang.length) {
    const id = hang.pop(); if (thay.has(id)) continue;
    thay.add(id); hang.push(...k.commits.find(c => c.id === id).cha);
  }
  return k.commits.filter(c => thay.has(c.id) && c.them).sort((a, b) => a.col - b.col);
}

function veGit(el, k) {
  el.querySelector('.sd-do-thi').innerHTML = veDoThi(k);
  el.querySelector('.sd-lenh').innerHTML = k.lenh
    ? `<span class="sd-dau-lenh">$</span> ${esc(k.lenh)}${k.ra ? `\n<span class="c">${esc(k.ra)}</span>` : ''}`
    : '<span class="c"># chưa gõ lệnh nào</span>';

  const nhanh = Object.keys(k.refs).sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : 0))
    .map(n => (n === k.head ? '* ' : '  ') + n).join('\n');
  el.querySelector('.sd-file').innerHTML = k.file
    ? `<p class="sd-file-ten">${k.file.ten}</p><pre>${k.file.dong.map(([cls, d]) => `<span class="${cls}">${esc(d)}</span>`).join('')}</pre>`
    : `<p class="sd-file-ten">Folder đang thấy <small>(đứng ở ${esc(k.head)})</small></p>
       <ul>${tinhNang(k).map(c => `<li class="${k.cmMoi.includes(c.id) || k.moiFolder ? 'moi' : ''}">✓ ${esc(c.them)} <small>${c.id}</small></li>`).join('')}</ul>
       <p class="sd-file-ten">git branch</p><pre>${esc(nhanh)}</pre>`;
}

const SAN_GIT = `<div class="sd-do-thi"></div>
    <div class="sd-duoi"><pre class="code sd-lenh"></pre><div class="sd-file"></div></div>`;

function khungBranch() {
  const r = taoRepo(), ds = [], chup = o => ds.push(r.anh(o));
  r.commit('C1', 'Tạo trang', 0, 0, [], 'Trang chủ');
  r.commit('C2', 'Tìm kiếm', 1, 0, ['C1'], 'Ô tìm kiếm');
  r.refs.main = 'C2';
  chup({ cap: 'Dự án có 2 commit trên <code>main</code>. <b>main</b> không phải cái thùng chứa code, nó chỉ là <b>một cái nhãn</b> dán vào commit mới nhất.' });

  r.refs[NHANH] = 'C2'; r.head = NHANH;
  chup({ lenh: `git switch -c ${NHANH}`, ra: `Switched to a new branch '${NHANH}'`,
    cap: 'Tạo nhánh = <b>dán thêm một nhãn</b> vào đúng commit đang đứng. Không copy file nào, chưa tới một giây. Dấu <code>*</code> chuyển sang nhánh mới.' });

  r.commit('A1', 'Vẽ nút', 2, 1, ['C2'], 'Nút đánh giá'); r.refs[NHANH] = 'A1';
  chup({ lenh: 'git commit -m "Vẽ nút đánh giá"',
    cap: `Commit trên nhánh: nhãn <b>${NHANH}</b> nhích lên theo commit mới. Nhãn <b>main</b> đứng yên.` });

  r.commit('A2', 'Lưu số sao', 3, 1, ['A1'], 'Lưu số sao'); r.refs[NHANH] = 'A2';
  chup({ lenh: 'git commit -m "Lưu số sao"', cap: 'Thêm một commit nữa. main vẫn chưa biết gì về nút đánh giá.' });

  r.head = 'main';
  chup({ lenh: 'git switch main', ra: "Switched to branch 'main'", moiFolder: true,
    cap: 'Quay về main: folder trở lại đúng như C2, <b>không còn nút đánh giá</b>. Hai commit trên nhánh vẫn nằm đó, không mất gì.' });

  r.commit('C3', 'Sửa chân trang', 4, 0, ['C2'], 'Sửa chân trang'); r.refs.main = 'C3';
  chup({ lenh: 'git commit -m "Sửa chân trang"',
    cap: 'Trong lúc đó main cũng đi tiếp. Hai nhánh giờ tách ra hai hướng. Muốn gộp lại thì cần <a href="../merge/">Merge</a>.' });
  return ds;
}

const DONG_MAIN = "brief: 'Gộp thay đổi từ nhánh này vào nhánh kia.'";
const DONG_NHANH = "brief: 'Trộn hai nhánh làm một.'";

function khungMerge(loai) {
  const r = taoRepo(), ds = [], chup = o => ds.push(r.anh(o));
  const xd = loai === 'xung-dot';
  r.commit('C1', 'Tạo trang', 0, 0, [], 'Trang chủ');
  r.commit('C2', 'Tìm kiếm', 1, 0, ['C1'], 'Ô tìm kiếm');
  r.commit('A1', 'Vẽ nút', 2, 1, ['C2'], 'Nút đánh giá');
  r.commit('A2', xd ? 'Sửa brief' : 'Lưu số sao', 3, 1, ['A1'], xd ? null : 'Lưu số sao');
  r.commit('C3', xd ? 'Sửa brief' : 'Sửa chân trang', 4, 0, ['C2'], xd ? null : 'Sửa chân trang');
  r.refs = { main: 'C3', [NHANH]: 'A2' };
  const haiBan = { ten: 'terms.js, cùng một dòng ở hai nơi', dong: [['c', '# trên main (C3)'], ['a', DONG_MAIN], ['c', `# trên ${NHANH} (A2)`], ['b', DONG_NHANH]] };

  if (!xd) {
    chup({ cap: `Đang đứng ở main. main có C3 (sửa chân trang), ${NHANH} có A1, A2 (nút đánh giá). <b>Hai bên sửa hai chỗ khác nhau.</b>` });
    r.commit('M', 'Merge', 5, 0, ['C3', 'A2'], null); r.refs.main = 'M';
    chup({ lenh: `git merge ${NHANH}`, ra: "Merge made by the 'ort' strategy.", moiFolder: true,
      cap: 'Không đụng nhau nên Git <b>tự gộp được</b>. Nó tạo một <b>commit gộp</b> (M) có hai cha là C3 và A2. Folder trên main giờ có đủ cả hai phần.' });
    delete r.refs[NHANH];
    chup({ lenh: `git branch -d ${NHANH}`, ra: `Deleted branch ${NHANH} (was A2).`,
      cap: 'Nhánh xong việc thì xoá. Xoá nhánh chỉ là <b>gỡ nhãn</b>: A1, A2 vẫn nằm nguyên trong lịch sử của main.' });
  } else {
    chup({ file: haiBan, cap: `Lần này cả main (C3) lẫn ${NHANH} (A2) <b>cùng sửa một dòng</b> trong <code>terms.js</code>, mỗi bên một câu khác nhau.` });
    r.cho = { id: 'M', msg: 'đang chờ…', col: 5, lan: 0, cha: ['C3', 'A2'] };
    chup({ lenh: `git merge ${NHANH}`, ra: 'CONFLICT (content): Merge conflict in terms.js\nAutomatic merge failed; fix conflicts and then commit the result.',
      file: { ten: 'terms.js, Git ghi cả hai bản vào file', dong: [['xd', '<<<<<<< HEAD'], ['a', DONG_MAIN], ['xd', '======='], ['b', DONG_NHANH], ['xd', `>>>>>>> ${NHANH}`]] },
      cap: 'Git <b>không đoán</b> câu nào đúng. Nó dừng lại giữa chừng, ghi cả hai bản vào file, đánh dấu bằng <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code> và <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code>, rồi chờ bạn.' });
    chup({ lenh: '# mở terms.js, sửa bằng tay',
      file: { ten: 'terms.js, sau khi bạn sửa', dong: [['ok', DONG_MAIN]] },
      cap: 'Bạn đọc cả hai, <b>giữ lại câu đúng, xoá ba dòng đánh dấu</b>. Git vẫn đang chờ: lần gộp chưa xong cho tới khi bạn commit.' });
    r.cho = null;
    r.commit('M', 'Merge', 5, 0, ['C3', 'A2'], null); r.refs.main = 'M';
    chup({ lenh: 'git add -A && git commit', ra: `[main M] Merge branch '${NHANH}'`,
      file: { ten: 'terms.js trên main', dong: [['ok', DONG_MAIN]] },
      cap: 'Commit là xong. Commit gộp M ghi lại cả hai nhánh <b>và</b> cách bạn chọn khi hai bên xung đột.' });
  }
  return ds;
}

const branchWidget = el => trinhChieu(el, {
  tieuDe: '👀 Xem nhánh hoạt động thế nào',
  cheDo: { branch: { nhan: 'Branch', khung: khungBranch } },
  san: SAN_GIT,
  ve: veGit
});

const mergeWidget = el => trinhChieu(el, {
  tieuDe: '👀 Xem Git gộp nhánh',
  cheDo: {
    'khac-cho': { nhan: 'Sửa hai chỗ khác nhau', khung: () => khungMerge('khac-cho') },
    'xung-dot': { nhan: 'Cùng sửa một dòng', khung: () => khungMerge('xung-dot') }
  },
  san: SAN_GIT,
  ve: veGit
});

// ── CI/CD ──
// Cùng file workflow với phần code của trang: push → checkout → npm ci → playwright test, thêm bước deploy.
const TRAM = [
  { id: 'push', icon: '⬆️', ten: 'Push' },
  { id: 'checkout', icon: '📥', ten: 'Checkout' },
  { id: 'cai', icon: '📦', ten: 'npm ci' },
  { id: 'test', icon: '🧪', ten: 'Test' },
  { id: 'deploy', icon: '🚀', ten: 'Deploy' }
];
const CHU_TT = { cho: 'chờ', chay: 'đang chạy…', dat: 'đạt', hong: 'hỏng', 'bo-qua': 'bỏ qua' };

function khungCi(loai) {
  const ds = [];
  let tt = Object.fromEntries(TRAM.map(t => [t.id, 'cho'])), truoc = { ...tt };
  let web = 'v12';
  const chup = o => {
    const doi = TRAM.filter(t => tt[t.id] !== truoc[t.id]).map(t => t.id);
    ds.push({ tt: { ...tt }, doi, web, webMoi: o.webMoi || false, ...o });
    truoc = { ...tt };
  };
  const dat = (...ids) => ids.forEach(id => { tt[id] = 'dat'; });

  if (loai === 'flaky') {
    chup({ lenh: 'npx playwright test', log: [['ok', '56 passed (48s)']],
      cap: 'Trên máy bạn: <b>56 test đều qua</b>. Bạn tự tin push lên.' });
  } else {
    chup({ log: [['c', '# chưa có lần chạy nào']],
      cap: 'Bạn sửa code xong. Web của khách đang chạy bản <b>v12</b>. Bấm ▶ để xem điều gì xảy ra khi bạn push.' });
  }

  dat('push'); tt.checkout = 'chay';
  chup({ lenh: 'git push', log: [['', 'on: [push] → khởi động workflow test.yml'], ['', '▶ actions/checkout@v4']],
    cap: 'Push xong là GitHub thấy commit mới và <b>tự khởi động pipeline</b> theo file <code>.github/workflows/test.yml</code>. Không ai phải bấm nút.' });

  dat('checkout'); tt.cai = 'chay';
  chup({ log: [['', '▶ npm ci'], ['c', 'xoá node_modules, cài lại từ package-lock.json…']],
    cap: 'Máy CI là <b>một máy mới tinh</b>: tải code về, cài lại thư viện từ đầu. Không có gì sót lại từ máy bạn, kể cả dữ liệu cũ.' });

  dat('cai'); tt.test = 'chay';
  chup({ log: [['c', 'added 312 packages in 9s'], ['', '▶ npx playwright test'], ['', 'Running 56 tests using 2 workers']],
    cap: 'Tới trạm kiểm tra: chạy <b>toàn bộ</b> test, không chỉ mấy cái bạn nhớ ra.' });

  if (loai === 'xanh') {
    dat('test'); tt.deploy = 'chay';
    chup({ log: [['ok', '56 passed (1.4m)'], ['', '▶ deploy']],
      cap: 'Tất cả đạt. Đó là phần <b>CI</b>: mọi thay đổi đều được kiểm tra cùng một cách. Giờ tới phần <b>CD</b>.' });
    dat('deploy'); web = 'v13';
    chup({ webMoi: true, log: [['ok', '56 passed (1.4m)'], ['ok', '✓ Đã phát hành v13']],
      cap: 'Test đạt thì <b>tự đưa lên web thật</b>. Khách thấy bản v13 mà không ai phải copy file lên server.' });
  } else if (loai === 'do') {
    tt.test = 'hong'; tt.deploy = 'bo-qua';
    chup({ log: [['xd', '✘ gio-hang.spec.js › tính tổng tiền'], ['', '  Expected: 120000'], ['', '  Received: 100000'], ['xd', '1 failed, 55 passed']],
      cap: 'Một test đỏ, <b>pipeline dừng ngay tại trạm đó</b>. Bước Deploy bị bỏ qua.' });
    chup({ log: [['xd', '✘ Run failed: test'], ['c', '📧 đã gửi email cho người vừa push']],
      cap: 'Web của khách <b>vẫn là v12</b>: bản lỗi không bao giờ tới tay họ. Người vừa push nhận email báo đỏ, sửa xong push lại thì pipeline chạy lại từ đầu.' });
  } else {
    tt.test = 'hong'; tt.deploy = 'bo-qua';
    chup({ log: [['xd', '✘ dang-nhap.spec.js › hiện lời chào'], ['', "  Timeout 5000ms exceeded"], ['', "  waiting for getByText('Xin chào')"], ['xd', '1 failed, 55 passed']],
      cap: 'Đỏ, mà bạn <b>không sửa dòng nào</b> liên quan tới đăng nhập. Máy CI chậm hơn máy bạn, chữ chưa kịp hiện thì test đã hết giờ chờ.' });
    tt.test = 'chay'; tt.deploy = 'cho';
    chup({ lenh: '# bấm "Re-run jobs" trên GitHub', log: [['', '▶ npx playwright test (lần 2)']],
      cap: 'Bấm chạy lại, cùng đúng code đó…' });
    dat('test', 'deploy'); web = 'v13';
    chup({ webMoi: true, log: [['ok', '56 passed (1.5m)'], ['ok', '✓ Đã phát hành v13']],
      cap: '…xanh. Cùng một code mà lúc đỏ lúc xanh: đó là <a href="../flaky-test/">flaky test</a>. Đừng tập thói quen bấm chạy lại cho xanh: mỗi lần như vậy, cả đội tin CI ít đi một chút.' });
  }
  return ds;
}

function veCi(el, k) {
  el.querySelector('.sd-ong').innerHTML = TRAM.map(t => {
    const cls = ['sd-tram', k.tt[t.id], k.doi.includes(t.id) && 'moi'].filter(Boolean).join(' ');
    return `<li class="${cls}" data-tram="${t.id}"><span class="sd-tram-icon" aria-hidden="true">${t.icon}</span>
      <b>${t.ten}</b><small>${CHU_TT[k.tt[t.id]]}</small></li>`;
  }).join('');
  el.querySelector('.sd-lenh').innerHTML = (k.lenh ? `<span class="sd-dau-lenh">$</span> ${esc(k.lenh)}\n` : '') +
    k.log.map(([cls, d]) => `<span class="${cls}">${esc(d)}</span>`).join('\n');
  el.querySelector('.sd-web').innerHTML = `<p class="sd-file-ten">🌐 Web của khách</p>
    <p class="sd-ban${k.webMoi ? ' moi' : ''}">${k.web}</p>
    <p class="sd-web-chu">${k.webMoi ? 'vừa lên bản mới' : k.tt.deploy === 'bo-qua' ? 'giữ nguyên bản cũ, an toàn' : 'đang chạy bình thường'}</p>`;
}

const ciWidget = el => trinhChieu(el, {
  tieuDe: '👀 Xem pipeline chạy',
  cheDo: {
    xanh: { nhan: 'Test đạt', khung: () => khungCi('xanh') },
    do: { nhan: 'Test đỏ', khung: () => khungCi('do') },
    flaky: { nhan: 'Máy tôi chạy được mà', khung: () => khungCi('flaky') }
  },
  san: `<ol class="sd-ong" aria-label="Các trạm của pipeline"></ol>
    <div class="sd-duoi"><pre class="code sd-lenh"></pre><div class="sd-file sd-web"></div></div>`,
  ve: veCi
});

const SO_DO = { join: joinWidget, branch: branchWidget, merge: mergeWidget, 'ci-cd': ciWidget };
for (const el of document.querySelectorAll('.so-do[data-so-do]')) SO_DO[el.dataset.soDo]?.(el);

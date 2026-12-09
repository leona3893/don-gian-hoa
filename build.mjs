// Sinh trang tĩnh cho từng thuật ngữ + trang lộ trình + so sánh + sổ tay + sitemap.
// Chạy lại mỗi khi sửa terms.js hoặc chi-tiet.js:   node build.mjs
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { TERMS, slugify } from './terms.js';
import { TRACKS, CHI_TIET } from './chi-tiet.js';
import { SO_SANH } from './so-sanh.js';
import { SO_TAY } from './so-tay.js';
import { renderOG } from './og.mjs';
import { HINH } from './hinh.js';
import { marked } from 'marked';

const SITE = 'https://leona3893.github.io/don-gian-hoa/';
const OUT = 'thuat-ngu';

// Thẻ meta ảnh chia sẻ. Ảnh do og.mjs sinh ra, nằm trong thư mục og/.
const ogMeta = file => `<meta property="og:image" content="${SITE}${file}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${SITE}${file}" />`;

const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Menu đầu trang, dùng chung mọi trang. `up` = đường lên gốc site ('../', '../../'…).
const menu = up => `<header><a class="brand" href="${up}"><div class="mark">⌁</div> IT nói tiếng người</a><div class="nav"><span class="tagline">Không cần biết code vẫn hiểu được công nghệ.</span><a href="${up}lo-trinh/">Lộ trình</a><a href="${up}so-sanh/">So sánh</a><a href="${up}so-tay/">Sổ tay</a><a href="${up}tu-hoc/">Tự học</a></div></header>`;

// ── Chân trang ──
const EMAIL_LIEN_HE = 'letitgodue@gmail.com';
// Kênh mạng xã hội: để trống thì không hiện icon (icon dẫn tới kênh trống còn tệ hơn không có).
const MANG_XA_HOI = { facebook: '', youtube: '' };
// Form đăng ký nhận bài mới, nối với Google Form. Lấy từ link "điền sẵn" của form:
//   form  = https://docs.google.com/forms/d/e/<ID>/formResponse
//   truong = entry.<số> của câu hỏi email
// Để trống thì ô đăng ký hiện ở trạng thái "Sắp mở", không gửi được.
const DANG_KY = { form: '', truong: '' };
// Ô "Bài này có dễ hiểu không?" cuối mỗi bài. Dán URL Web App của Apps Script vào đây
// (dạng https://script.google.com/macros/s/<ID>/exec — cách tạo: noi-dung/apps-script/phan-hoi.gs).
// Để trống thì ô phản hồi không hiện ở trang nào.
const PHAN_HOI_URL = 'https://script.google.com/macros/s/AKfycbzCFEoUrIpEO3a73jSoXOP4h4nwCfMkP575mfvxHwMi1X3afJH-S-85bElNcajlJWUTUg/exec';

// `up` = đường lên gốc site, để trỏ đúng tới phan-hoi.js.
const phanHoi = up => PHAN_HOI_URL ? `
      <section class="phan-hoi" data-url="${esc(PHAN_HOI_URL)}" aria-label="Phản hồi về bài này">
        <div class="ph-hoi"><p>Bài này có dễ hiểu không?</p><button type="button" data-loai="co">👍 Dễ hiểu</button><button type="button" data-loai="khong">👎 Còn khó</button></div>
        <p class="ph-cam-on">Cảm ơn bạn đã bấm!</p>
        <form class="ph-form" hidden><label><span></span><small>Không bắt buộc. Đừng ghi tên, email hay thông tin cá nhân.</small><textarea maxlength="1000" rows="3"></textarea></label><button type="submit">Gửi góp ý</button></form>
        <p class="ph-xong">Đã nhận góp ý. Mình đọc hết từng cái.</p>
      </section>
      <script src="${up}phan-hoi.js" defer></script>
      ` : '';

const ICON = {
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v9h4v-9h3l.5-4h-3.5V8.8c0-.5.3-.8.5-.8z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9l5.8 3.1z"/></svg>'
};
const TEN_MXH = { facebook: 'Facebook', youtube: 'YouTube' };

const oDangKy = () => DANG_KY.form
  // Gửi vào iframe ẩn để trang không bị chuyển sang trang cảm ơn của Google.
  ? `<form class="foot-form" action="${DANG_KY.form}" method="POST" target="dang-ky-iframe" onsubmit="this.classList.add('da-gui')"><input type="email" name="${DANG_KY.truong}" placeholder="Email của bạn" aria-label="Email của bạn" required /><button type="submit">Đăng ký</button><p class="foot-cam-on" role="status">Cảm ơn bạn! Bài mới sẽ được gửi tới hộp thư này.</p></form><iframe name="dang-ky-iframe" title="Gửi đăng ký" hidden></iframe>`
  : `<form class="foot-form" aria-disabled="true"><input type="email" placeholder="Email của bạn" aria-label="Email của bạn" disabled /><button type="button" disabled>Sắp mở</button></form>`;

// Dùng chung mọi trang. Trên điện thoại menu đầu trang bị ẩn, nên đây là chỗ
// duy nhất để đi tiếp sang các mục khác sau khi đọc xong.
const footer = up => {
  const home = up || './';
  const mxh = Object.entries(MANG_XA_HOI).filter(([, link]) => link)
    .map(([k, link]) => `<a href="${link}" aria-label="${TEN_MXH[k]}" target="_blank" rel="noopener">${ICON[k]}</a>`).join('');
  return `<footer>
      <div class="foot-grid">
        <div class="foot-brand"><a class="brand" href="${home}"><div class="mark">⌁</div> IT nói tiếng người</a><p>Không cần biết code vẫn hiểu được công nghệ.</p>${mxh ? `<div class="foot-mxh">${mxh}</div>` : ''}</div>
        <nav class="foot-col" aria-label="Khám phá"><p class="foot-h">Khám phá</p><a href="${home}">Thuật ngữ</a><a href="${up}lo-trinh/">Lộ trình</a><a href="${up}so-sanh/">So sánh</a><a href="${up}so-tay/">Sổ tay</a><a href="${up}tu-hoc/">Tự học</a><a href="${up}thuc-hanh/">Thực hành</a></nav>
        <nav class="foot-col" aria-label="Về chúng tôi"><p class="foot-h">Về chúng tôi</p><a href="${up}gioi-thieu/">Giới thiệu</a><a href="mailto:${EMAIL_LIEN_HE}">Liên hệ</a><a href="${up}bao-mat/">Bảo mật</a></nav>
        <div class="foot-dk"><p class="foot-h">Nhận bài mới</p><p>Chỉ gửi khi có bài mới. Huỷ lúc nào cũng được.</p>${oDangKy()}</div>
      </div>
      <p class="foot-copy">© ${new Date().getFullYear()} IT nói tiếng người</p>
    </footer>`;
};

// Nhóm nào dùng bộ mốc nào. Không khai báo riêng thì rơi về bộ nền tảng.
const trackOf = cat => TRACKS[cat] || TRACKS._default;

// Mô tả cho thẻ meta: gọn, dưới ~160 ký tự để Google không cắt giữa chừng.
const metaDesc = t => {
  const s = `${t.name} là gì? ${t.plain}`;
  return s.length <= 158 ? s : s.slice(0, 155).replace(/\s+\S*$/, '') + '…';
};

// ── Bốn tầng: chỉ dựng khi thuật ngữ có mục trong chi-tiet.js ──
const layer = (n, ten) =>
  `<div class="layer"><div class="layer-no">${n}</div><div class="layer-name">${ten}</div><div class="layer-line"></div></div>`;

const bonTang = (t, d) => {
  const tr = trackOf(t.cat);
  const mocCuoi = tr.moc[d.notYet.toiMoc];
  const linkNext = n => TERMS.some(x => x.name === n.ten)
    ? `<a href="../${slugify(n.ten)}/">${esc(n.ten)}</a>`
    : `<span>${esc(n.ten)}</span>`;

  return `
    ${layer(1, 'Hiểu nó là gì')}
    <p class="plain">${esc(t.plain)}</p>
    <div class="analogy"><strong>Nói theo đời thường:</strong><br>${esc(t.analogy)}</div>
    <div class="leak"><h4>⚠ Chỗ ẩn dụ này hỏng</h4>${d.leak}</div>
${d.soDo ? `    <div class="so-do" data-so-do="${d.soDo}"><p class="sd-noscript">Bật JavaScript để xem sơ đồ chạy từng bước.</p></div>
    <script type="module" src="../../so-do.js"></script>
` : ''}
    ${layer(2, 'Code trông thế nào')}
    <pre class="code">${d.code}</pre>
    <p class="cap">${d.cap}</p>

    ${layer(3, 'Khi nào bạn dùng nó')}
    <div class="two">
      <div class="box yes"><h4>✓ Dùng khi</h4><ul>${d.yes.map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="box no"><h4>✗ Đừng dùng khi</h4><ul>${d.no.map(x => `<li>${x}</li>`).join('')}</ul></div>
    </div>
    <div class="notyet">
      <div class="row"><span class="k">Chưa cần biết:</span> ${d.notYet.gi}.</div>
      <div class="row"><span class="k">Để dành tới Mốc ${d.notYet.toiMoc} — ${esc(mocCuoi.ten)}:</span> ${esc(mocCuoi.tuKiem)}</div>
      <div class="row sign"><span class="k">Dấu hiệu bạn đã cần học nó:</span> ${d.notYet.dauHieu}</div>
    </div>

    ${layer(4, 'Đi đâu tiếp')}
    <ul class="nextlist">${d.next.map(n => `<li>${linkNext(n)}<span>${n.vi}</span></li>`).join('')}</ul>

    <div class="try"><h4>🧪 Thử 2 phút, không cần cài gì</h4>${d.try}</div>
    ${khoiSoSanh(t)}`;
};

// Trang thuật ngữ nào có mặt trong một bảng so sánh thì dẫn sang bảng đó.
const khoiSoSanh = t => {
  const lien = SO_SANH.filter(s => s.terms.includes(t.name));
  if (!lien.length) return '';
  return `
    <div class="so-sanh-lien">
      <h4>⚖ Hay bị nhầm với thuật ngữ khác</h4>
      <ul class="nextlist">${lien.map(s =>
        `<li><a href="../../so-sanh/${s.slug}/">${esc(s.h1)}</a><span>${s.terms.filter(x => x !== t.name).map(esc).join(' · ')}</span></li>`
      ).join('')}</ul>
    </div>`;
};

// Bản rút gọn cho thuật ngữ chưa có nội dung 4 tầng.
const banGon = t => {
  const related = t.related
    .filter(r => TERMS.some(x => x.name === r))
    .map(r => `<a href="../${slugify(r)}/">${esc(r)}</a>`)
    .join('');
  return `
      <p class="brief">${esc(t.brief)}</p>
      <p class="plain">${esc(t.plain)}</p>
      <div class="analogy"><strong>Nói theo đời thường:</strong><br>${esc(t.analogy)}</div>
      <h2>Thuật ngữ liên quan</h2>
      <div class="related">${related}</div>`;
};

const page = t => {
  const slug = slugify(t.name);
  const url = `${SITE}${OUT}/${slug}/`;
  const title = `${t.name} là gì? Giải thích dễ hiểu — IT nói tiếng người`;
  const desc = metaDesc(t);
  const d = CHI_TIET[t.name];
  const tr = trackOf(t.cat);

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTerm',
    name: t.name,
    description: t.plain,
    inLanguage: 'vi',
    url,
    inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'IT nói tiếng người', url: SITE }
  };
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE },
      { '@type': 'ListItem', position: 2, name: t.name, item: url }
    ]
  };

  const badge = d
    ? `<a class="badge-moc" href="../../lo-trinh/#${tr.id}-${d.moc}">Mốc ${d.moc} · ${esc(tr.moc[d.moc].ten)}</a>`
    : '';

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/' + slug + '.png')}
  <link rel="stylesheet" href="../../styles.css" />
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
  <script type="application/ld+json">${JSON.stringify(crumbs)}</script>
</head>
<body>
  <main class="wrap">
    ${menu('../../')}
    <nav class="crumb"><a href="../../">Trang chủ</a> › ${esc(t.name)}</nav>
    <article class="article">
      <span class="tag">${esc(t.cat)}</span>${badge}
      <h1>${t.icon} ${esc(t.name)} là gì?</h1>
      ${d ? `<p class="brief">${esc(t.brief)}</p>${bonTang(t, d)}` : banGon(t)}
      ${phanHoi('../../')}<a class="back" href="../../">← Xem tất cả thuật ngữ</a>
    </article>
    ${footer('../../')}
  </main>
</body>
</html>
`;
};

// ── Trang lộ trình: giải thích các mốc của từng nhóm ──
const trangLoTrinh = () => {
  const url = `${SITE}lo-trinh/`;
  const nhom = Object.entries(TRACKS).map(([key, tr]) => {
    const soTerm = TERMS.filter(t => key === '_default' ? !TRACKS[t.cat] : t.cat === key).length;
    return `
    <div class="track" id="${tr.id}">
      <h3>${esc(tr.ten)}</h3>
      <p class="cho">Cho: ${esc(tr.cho)} · ${soTerm} thuật ngữ</p>
      ${Object.entries(tr.moc).map(([n, m]) => `
      <div class="moc-row" id="${tr.id}-${n}">
        <div class="num">${n}</div>
        <div><b>${esc(m.ten)}</b><span>Tự kiểm: ${esc(m.tuKiem)}</span></div>
      </div>`).join('')}
    </div>`;
  }).join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lộ trình — bạn đang ở mốc nào? · IT nói tiếng người</title>
  <meta name="description" content="Ba mốc học cho từng nhóm: Kiểm thử, AI và Nền tảng. Đo bằng việc bạn làm được, không đo bằng thời gian đã học." />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="Lộ trình — bạn đang ở mốc nào?" />
  <meta property="og:description" content="Ba mốc học cho từng nhóm, đo bằng việc bạn làm được chứ không phải thời gian đã học." />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/lo-trinh.png')}
  <link rel="stylesheet" href="../styles.css" />
</head>
<body>
  <main class="wrap">
    ${menu('../')}
    <nav class="crumb"><a href="../">Trang chủ</a> › Lộ trình</nav>
    <article class="article">
      <h1>Bạn đang ở mốc nào?</h1>
      <p class="plain">“Người mới” hay “đã có kinh nghiệm” là cách chia gần như vô nghĩa, vì mỗi người học một tốc độ. Ở đây chia theo <strong>việc bạn làm được</strong>: đọc câu tự kiểm, trả lời được thì bạn đã qua mốc đó.</p>
      <p class="cap">Mỗi nhóm thuật ngữ có bộ mốc riêng, vì người học automation và người muốn hiểu AI đi hai con đường khác nhau.</p>
      ${nhom}
      <a class="back" href="../">← Xem tất cả thuật ngữ</a>
    </article>
    ${footer('../')}
  </main>
</body>
</html>
`;
};

// ── Trang so sánh ──
const trangSoSanh = s => {
  const url = `${SITE}so-sanh/${s.slug}/`;
  const title = `${s.h1} — IT nói tiếng người`;
  const desc = s.tldr.replace(/<[^>]+>/g, '').slice(0, 155).replace(/\s+\S*$/, '') + '…';
  const linkTerm = n => TERMS.some(x => x.name === n)
    ? `<a href="../../thuat-ngu/${slugify(n)}/">${esc(n)}</a>` : esc(n);

  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: s.faq.map(f => ({
      '@type': 'Question', name: f.h,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE },
      { '@type': 'ListItem', position: 2, name: 'So sánh', item: `${SITE}so-sanh/` },
      { '@type': 'ListItem', position: 3, name: s.h1, item: url }
    ]
  };

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="${esc(s.h1)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/so-sanh-' + s.slug + '.png')}
  <link rel="stylesheet" href="../../styles.css" />
  <script type="application/ld+json">${JSON.stringify(faqLd)}</script>
  <script type="application/ld+json">${JSON.stringify(crumbs)}</script>
</head>
<body>
  <main class="wrap">
    ${menu('../../')}
    <nav class="crumb"><a href="../../">Trang chủ</a> › <a href="../">So sánh</a> › ${esc(s.h1)}</nav>
    <article class="article">
      <span class="tag">${esc(s.cat)}</span>
      <h1>${esc(s.h1)}</h1>
      <div class="tldr"><b>Trả lời ngắn</b>${s.tldr}</div>

      <h2>Bảng so sánh</h2>
      <div class="bang-wrap"><table class="bang">
        <thead><tr><th></th>${s.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
        <tbody>${s.rows.map(r =>
          `<tr><th scope="row">${esc(r.k)}</th>${r.v.map(v => `<td>${v}</td>`).join('')}</tr>`
        ).join('')}</tbody>
      </table></div>

      <div class="nho"><h4>💡 Cách nhớ</h4>${s.nho}</div>

      <h2>Chọn cái nào?</h2>
      <ul class="chon">${s.chon.map(c =>
        `<li><b>Nếu ${c.neu}</b><span>→ ${c.thi}</span></li>`
      ).join('')}</ul>

      <div class="leak"><h4>⚠ Bẫy thường gặp</h4><p>${s.bay}</p></div>

      <h2>Câu hỏi hay gặp</h2>
      <dl class="faq">${s.faq.map(f =>
        `<dt>${esc(f.h)}</dt><dd>${esc(f.a)}</dd>`
      ).join('')}</dl>

      <h2>Đọc kỹ từng thuật ngữ</h2>
      <div class="related">${s.terms.map(linkTerm).join('')}</div>

      ${phanHoi('../../')}<a class="back" href="../">← Xem các bảng so sánh khác</a>
    </article>
    ${footer('../../')}
  </main>
</body>
</html>
`;
};

const trangSoSanhIndex = () => {
  const url = `${SITE}so-sanh/`;
  const nhom = [...new Set(SO_SANH.map(s => s.cat))];
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>So sánh — những thuật ngữ hay bị nhầm lẫn · IT nói tiếng người</title>
  <meta name="description" content="Mock hay Stub? Smoke hay Sanity? Unit, Integration hay E2E? Bảng so sánh trả lời thẳng, kèm cách nhớ và bẫy thường gặp." />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="So sánh — những thuật ngữ hay bị nhầm lẫn" />
  <meta property="og:description" content="Bảng so sánh trả lời thẳng, kèm cách nhớ và bẫy thường gặp." />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/so-sanh.png')}
  <link rel="stylesheet" href="../styles.css" />
</head>
<body>
  <main class="wrap">
    ${menu('../')}
    <nav class="crumb"><a href="../">Trang chủ</a> › So sánh</nav>
    <article class="article">
      <h1>Hay bị nhầm lẫn</h1>
      <p class="plain">Biết định nghĩa từng cái là một chuyện. Biết <strong>khi nào dùng cái nào</strong> lại là chuyện khác. Mỗi bảng dưới đây trả lời thẳng trong một câu, rồi mới đi vào chi tiết.</p>
      ${nhom.map(c => `
      <h2>${esc(c)}</h2>
      <ul class="nextlist">${SO_SANH.filter(s => s.cat === c).map(s =>
        `<li><a href="${s.slug}/">${esc(s.h1)}</a><span>${s.tldr.replace(/<[^>]+>/g, '')}</span></li>`
      ).join('')}</ul>`).join('')}
      <a class="back" href="../">← Xem tất cả thuật ngữ</a>
    </article>
    ${footer('../')}
  </main>
</body>
</html>
`;
};

const trangSoTay = n => {
  const url = `${SITE}so-tay/${n.slug}/`;
  const title = `${n.h1} — IT nói tiếng người`;
  const desc = n.baiHoc.map(b => b.ten.replace(/<[^>]+>/g, '')).join(' · ').slice(0, 155);
  const linkTerm = t => TERMS.some(x => x.name === t)
    ? `<a href="../../thuat-ngu/${slugify(t)}/">${esc(t)}</a>` : esc(t);
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE },
      { '@type': 'ListItem', position: 2, name: 'Sổ tay', item: `${SITE}so-tay/` },
      { '@type': 'ListItem', position: 3, name: n.h1, item: url }
    ]
  };

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="${esc(n.h1)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/so-tay-' + n.slug + '.png')}
  <link rel="stylesheet" href="../../styles.css" />
  <script type="application/ld+json">${JSON.stringify(crumbs)}</script>
</head>
<body>
  <main class="wrap">
    ${menu('../../')}
    <nav class="crumb"><a href="../../">Trang chủ</a> › <a href="../">Sổ tay</a> › ${esc(n.h1)}</nav>
    <article class="article so-tay">
      <span class="tag">${esc(n.cat)}</span>
      <h1>${esc(n.h1)}</h1>
      ${n.loi ? `<pre class="loi">${esc(n.loi)}</pre>` : `<p class="hoi">${n.hoi}</p>`}

      <h2>${n.loi ? 'Sửa' : 'Gõ thử'}</h2>
      <pre class="code">${n.sua.map(esc).join('\n')}</pre>

      <h2>Vì sao &amp; nhớ gì</h2>
      <ol class="bai-hoc">${n.baiHoc.map(b =>
        `<li><b>${b.ten}</b> — ${b.y}</li>`
      ).join('')}</ol>

      <p class="lien-quan">Liên quan: ${n.terms.map(linkTerm).join(' · ')}</p>

      ${phanHoi('../../')}<a class="back" href="../">← Xem các ghi chú khác</a>
    </article>
    ${footer('../../')}
  </main>
</body>
</html>
`;
};

const trangSoTayIndex = () => {
  const url = `${SITE}so-tay/`;
  const nhom = [...new Set(SO_TAY.map(n => n.cat))];
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sổ tay — lỗi thật gặp khi thực hành · IT nói tiếng người</title>
  <meta name="description" content="Ghi chép những lỗi thật gặp khi thực hành: máy báo gì, gõ gì để sửa, và nhớ gì cho lần sau." />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="Sổ tay — lỗi thật gặp khi thực hành" />
  <meta property="og:description" content="Máy báo gì, gõ gì để sửa, và nhớ gì cho lần sau." />
  <meta property="og:url" content="${url}" />
  ${ogMeta('og/so-tay.png')}
  <link rel="stylesheet" href="../styles.css" />
</head>
<body>
  <main class="wrap">
    ${menu('../')}
    <nav class="crumb"><a href="../">Trang chủ</a> › Sổ tay</nav>
    <article class="article">
      <h1>Sổ tay</h1>
      <p class="plain">Lỗi thật, gặp khi tự tay thực hành. Mỗi ghi chú chỉ có ba phần: <strong>máy báo gì</strong>, <strong>gõ gì để sửa</strong>, và <strong>nhớ gì cho lần sau</strong>.</p>
      ${nhom.map(c => `
      <h2>${esc(c)}</h2>
      <ul class="nextlist">${SO_TAY.filter(n => n.cat === c).map(n =>
        `<li><a href="${n.slug}/">${esc(n.h1)}</a><span>${n.baiHoc.map(b => esc(b.ten.replace(/<[^>]+>/g, ''))).join(' · ')}</span></li>`
      ).join('')}</ul>`).join('')}
      <a class="back" href="../">← Xem tất cả thuật ngữ</a>
    </article>
    ${footer('../')}
  </main>
</body>
</html>
`;
};

// ---- Tự học: bài viết dài, nguồn là Markdown trong noi-dung/tu-hoc/ ----
// Mỗi file .md có frontmatter (title, mota, so, moRong, bai) rồi tới nội dung.
const docMd = file => {
  const raw = fs.readFileSync(file, 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { ...meta, html: marked.parse(m[2]) };
};
const TU_HOC_DIR = 'noi-dung/tu-hoc';
// Mỗi series là một thư mục noi-dung/tu-hoc/<slug>/ chứa các bài 00-…md, 01-…md.
// Bài có số từ `phuLucTu` trở đi là phụ lục. `ogTien` là tiền tố tên ảnh chia sẻ của từng bài
// (series automation giữ tên cũ để link chia sẻ đã phát tán không bị gãy).
// Thư mục con du-lieu/ (nếu có) được chép nguyên sang tu-hoc/<slug>/du-lieu/ để người học tải về.
const SERIES_LIST = [
  { slug: 'ai-cho-tester', ten: 'AI cho tester', phuLucTu: 4, ogTien: 'tu-hoc-ai-cho-tester-',
    mota: 'Dùng AI vào việc test mà vẫn giữ tư duy tester, xử lý khi AI trả lời sai, và cách test chính những tính năng có AI.',
    huongDan: 'Đọc <strong>Bài 0</strong> trước, rồi làm theo thứ tự. Không cần biết code. Mỗi bài có ô <strong>✅ Làm ngay</strong> làm được với bất kỳ tool AI nào công ty cho phép dùng. Các mẫu prompt và checklist nằm ở <strong>Phụ lục</strong>, chép dùng được ngay.' },
  { slug: 'api-sql', ten: 'API & SQL cho tester manual', phuLucTu: 9, ogTien: 'tu-hoc-api-sql-',
    mota: 'Thấy bug trên màn hình, chỉ ra được nó nằm ở giao diện, API hay database — mỗi bài một domain, có bug thật để tự tìm.',
    huongDan: 'Đọc <strong>Bài 0</strong> trước, rồi làm theo thứ tự. Không cần biết code. Mỗi bài có ô <strong>✅ Làm ngay</strong> chạy trên site luyện tập công khai hoặc dữ liệu mẫu tải về, và đáp án giấu sẵn để tự đối chiếu. Học xong, thử sức trên <a href="../../thuc-hanh/">Tiệm Tập Sự</a> — cửa hàng có đủ giao diện, API và database để test cả ba lớp.' },
  { slug: 'automation', ten: 'Automation cho người không giỏi code', phuLucTu: 13, ogTien: 'tu-hoc-',
    mota: 'Từ ngày đầu vào dự án tới lúc tự viết và tự sửa được test — từng bước nhỏ nhất, ví dụ lấy từ chính mã nguồn site này.',
    huongDan: 'Đọc <strong>Bài 0</strong> trước để đổi tư duy, rồi làm theo đúng thứ tự. Mỗi bài có ô <strong>✅ Làm ngay</strong> — việc phải tự tay làm trên máy, không chỉ đọc. Vướng lỗi thì tra <a href="../../so-tay/">Sổ tay</a>.' }
].map(s => ({ ...s, bai: fs.readdirSync(`${TU_HOC_DIR}/${s.slug}`).filter(f => f.endsWith('.md')).sort()
  .map(f => {
    const b = { ...docMd(`${TU_HOC_DIR}/${s.slug}/${f}`), slug: f.replace(/^\d+-/, '').replace(/\.md$/, ''), series: s.slug };
    return { ...b, phuLuc: Number(b.so) >= s.phuLucTu };
  }) }));
const BAI = SERIES_LIST.flatMap(s => s.bai);
const seriesOf = b => SERIES_LIST.find(s => s.slug === b.series);
const MO_RONG = fs.readdirSync(`${TU_HOC_DIR}/mo-rong`).filter(f => f.endsWith('.md')).sort()
  .map(f => ({ ...docMd(`${TU_HOC_DIR}/mo-rong/${f}`), slug: f.replace(/\.md$/, '') }));
// Trang mở rộng thuộc series của bài nó gắn vào; không gắn bài nào thì thuộc automation (như trước).
const moRongCua = s => MO_RONG.filter(m => (BAI.find(b => b.slug === m.bai)?.series || 'automation') === s.slug);
const nhanBai = b => b.phuLuc ? 'Phụ lục' : `Bài ${b.so}`;
const soBai = s => s.bai.filter(b => !b.phuLuc).length;

const headTuHoc = (up, { title, desc, url, og, type = 'article' }) => `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)} · IT nói tiếng người</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" href="${up}favicon.svg" type="image/svg+xml" />
  <meta property="og:type" content="${type}" />
  <meta property="og:site_name" content="IT nói tiếng người" />
  <meta property="og:locale" content="vi_VN" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  ${ogMeta(og)}
  <link rel="stylesheet" href="${up}styles.css" />
</head>`;

const trangBai = (s, b, i) => {
  const up = '../../../';
  const url = `${SITE}tu-hoc/${s.slug}/${b.slug}/`;
  const truoc = s.bai[i - 1], sau = s.bai[i + 1];
  const moRong = (b.moRong || '').split(',').map(x => x.trim()).filter(Boolean)
    .map(sl => MO_RONG.find(m => m.slug === sl)).filter(Boolean);
  return `${headTuHoc(up, { title: `${nhanBai(b)} — ${b.title}`, desc: b.mota, url, og: `og/${s.ogTien}${b.slug}.png` })}
<body>
  <main class="wrap">
    ${menu(up)}
    <nav class="crumb"><a href="${up}">Trang chủ</a> › <a href="../../">Tự học</a> › <a href="../">${esc(s.ten)}</a> › ${nhanBai(b)}</nav>
    <article class="article tu-hoc">
      <span class="tag">${nhanBai(b)} / ${soBai(s)}</span>
      <h1>${esc(b.title)}</h1>
      <p class="brief">${esc(b.mota)}</p>
      <div class="md">${b.html}</div>
      ${moRong.length ? `<div class="mo-rong"><h4>📎 Mở rộng — đọc sau, không bắt buộc</h4><ul>${moRong.map(m =>
        `<li><a href="../../mo-rong/${m.slug}/">${esc(m.title)}</a><span>${esc(m.mota)}</span></li>`).join('')}</ul></div>` : ''}
      <nav class="bai-nav">
        ${truoc ? `<a class="truoc" href="../${truoc.slug}/"><small>← ${nhanBai(truoc)}</small>${esc(truoc.title)}</a>` : '<span></span>'}
        ${sau ? `<a class="sau" href="../${sau.slug}/"><small>${nhanBai(sau)} →</small>${esc(sau.title)}</a>` : '<span></span>'}
      </nav>
      ${phanHoi(up)}<a class="back" href="../">← Mục lục ${esc(s.ten)}</a>
    </article>
    ${footer(up)}
  </main>
</body>
</html>
`;
};

const trangMoRong = m => {
  const up = '../../../';
  const url = `${SITE}tu-hoc/mo-rong/${m.slug}/`;
  const bai = BAI.find(b => b.slug === m.bai);
  return `${headTuHoc(up, { title: m.title, desc: m.mota, url, og: `og/tu-hoc-mo-rong-${m.slug}.png` })}
<body>
  <main class="wrap">
    ${menu(up)}
    <nav class="crumb"><a href="${up}">Trang chủ</a> › <a href="../../">Tự học</a> › Mở rộng</nav>
    <article class="article tu-hoc">
      <span class="tag">Mở rộng${bai ? ` · ${nhanBai(bai)}` : ''}</span>
      <h1>${esc(m.title)}</h1>
      <p class="brief">${esc(m.mota)}</p>
      ${bai ? `<p class="doc-khi">Đọc khi đã xong <a href="../../${bai.series}/${bai.slug}/">${nhanBai(bai)} — ${esc(bai.title)}</a>. Không cần đọc ở lần đầu.</p>` : ''}
      <div class="md">${m.html}</div>
      ${phanHoi(up)}${bai ? `<a class="back" href="../../${bai.series}/${bai.slug}/">← Quay lại ${nhanBai(bai)}</a>` : `<a class="back" href="../../">← Tự học</a>`}
    </article>
    ${footer(up)}
  </main>
</body>
</html>
`;
};

const trangSeries = s => {
  const up = '../../';
  const url = `${SITE}tu-hoc/${s.slug}/`;
  const moRong = moRongCua(s);
  return `${headTuHoc(up, { title: s.ten, desc: s.mota, url, og: `og/tu-hoc-${s.slug}.png`, type: 'website' })}
<body>
  <main class="wrap">
    ${menu(up)}
    <nav class="crumb"><a href="${up}">Trang chủ</a> › <a href="../">Tự học</a> › ${esc(s.ten)}</nav>
    <article class="article">
      <h1>${esc(s.ten)}</h1>
      <p class="plain">${esc(s.mota)}</p>
      <p class="brief">${s.huongDan}</p>
      <ol class="muc-luc">${s.bai.map(b =>
        `<li><a href="${b.slug}/"><small>${nhanBai(b)}</small>${esc(b.title)}</a><span>${esc(b.mota)}</span></li>`).join('')}</ol>
      ${moRong.length ? `<h2>Mở rộng</h2>
      <p class="brief">Đọc sau khi đã qua bài tương ứng. Trả lời câu “khi thấy thứ này trong dự án lạ, tester cần biết gì để không hoảng?”</p>
      <ul class="nextlist">${moRong.map(m =>
        `<li><a href="../mo-rong/${m.slug}/">${esc(m.title)}</a><span>${esc(m.mota)}</span></li>`).join('')}</ul>` : ''}
      <a class="back" href="../">← Tự học</a>
    </article>
    ${footer(up)}
  </main>
</body>
</html>
`;
};

const trangTuHocIndex = () => {
  const up = '../';
  const url = `${SITE}tu-hoc/`;
  return `${headTuHoc(up, { title: 'Tự học — lộ trình từng bước, từ số 0', desc: 'Lộ trình trả lời “tôi đang ở đâu”. Tự học trả lời “tôi làm gì tiếp” — từng bước nhỏ nhất, có việc để làm ngay.', url, og: 'og/tu-hoc.png', type: 'website' })}
<body>
  <main class="wrap">
    ${menu(up)}
    <nav class="crumb"><a href="${up}">Trang chủ</a> › Tự học</nav>
    <article class="article">
      <h1>Tự học</h1>
      <p class="plain"><a href="${up}lo-trinh/">Lộ trình</a> trả lời <strong>“tôi đang ở đâu”</strong>. Tự học trả lời <strong>“tôi làm gì tiếp”</strong> — từng bước nhỏ nhất, mỗi bài có việc để làm ngay, ví dụ lấy từ dự án thật.</p>
      <ul class="nextlist series">
        ${SERIES_LIST.map(s => { const n = moRongCua(s).length; return `<li><a href="${s.slug}/">${esc(s.ten)}</a><span>${esc(s.mota)}</span><small>${soBai(s)} bài${s.bai.some(b => b.phuLuc) ? ' + phụ lục' : ''}${n ? ` · ${n} trang mở rộng` : ''}</small></li>`; }).join('\n        ')}
      </ul>
      <a class="back" href="${up}">← Xem tất cả thuật ngữ</a>
    </article>
    ${footer(up)}
  </main>
</body>
</html>
`;
};

// ---- Trang đơn (Giới thiệu, Bảo mật): nguồn là Markdown trong noi-dung/trang/ ----
const TRANG = fs.readdirSync('noi-dung/trang').filter(f => f.endsWith('.md'))
  .map(f => ({ ...docMd(`noi-dung/trang/${f}`), slug: f.replace(/\.md$/, '') }));
const trangDon = p => {
  const up = '../';
  return `${headTuHoc(up, { title: p.title, desc: p.mota, url: `${SITE}${p.slug}/`, og: `og/${p.slug}.png`, type: 'website' })}
<body>
  <main class="wrap">
    ${menu(up)}
    <nav class="crumb"><a href="${up}">Trang chủ</a> › ${esc(p.title)}</nav>
    <article class="article tu-hoc">
      <h1>${esc(p.title)}</h1>
      <p class="brief">${esc(p.mota)}</p>
      <div class="md">${p.html}</div>
    </article>
    ${footer(up)}
  </main>
</body>
</html>
`;
};

// --- Sinh trang ---
let written = 0, coChiTiet = 0;
for (const t of TERMS) {
  const dir = path.join(OUT, slugify(t.name));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(t), 'utf8');
  written++;
  if (CHI_TIET[t.name]) coChiTiet++;
}

fs.mkdirSync('lo-trinh', { recursive: true });
fs.writeFileSync(path.join('lo-trinh', 'index.html'), trangLoTrinh(), 'utf8');

fs.mkdirSync('so-sanh', { recursive: true });
fs.writeFileSync(path.join('so-sanh', 'index.html'), trangSoSanhIndex(), 'utf8');
for (const s of SO_SANH) {
  fs.mkdirSync(path.join('so-sanh', s.slug), { recursive: true });
  fs.writeFileSync(path.join('so-sanh', s.slug, 'index.html'), trangSoSanh(s), 'utf8');
}

fs.mkdirSync('tu-hoc/mo-rong', { recursive: true });
fs.writeFileSync(path.join('tu-hoc', 'index.html'), trangTuHocIndex(), 'utf8');
for (const s of SERIES_LIST) {
  fs.mkdirSync(path.join('tu-hoc', s.slug), { recursive: true });
  fs.writeFileSync(path.join('tu-hoc', s.slug, 'index.html'), trangSeries(s), 'utf8');
  s.bai.forEach((b, i) => {
    fs.mkdirSync(path.join('tu-hoc', s.slug, b.slug), { recursive: true });
    fs.writeFileSync(path.join('tu-hoc', s.slug, b.slug, 'index.html'), trangBai(s, b, i), 'utf8');
  });
  // Dữ liệu tải về (file .sql, .csv…) chép nguyên, không qua xử lý.
  const nguon = path.join(TU_HOC_DIR, s.slug, 'du-lieu');
  if (fs.existsSync(nguon)) {
    fs.mkdirSync(path.join('tu-hoc', s.slug, 'du-lieu'), { recursive: true });
    for (const f of fs.readdirSync(nguon)) fs.copyFileSync(path.join(nguon, f), path.join('tu-hoc', s.slug, 'du-lieu', f));
  }
}
for (const m of MO_RONG) {
  fs.mkdirSync(path.join('tu-hoc', 'mo-rong', m.slug), { recursive: true });
  fs.writeFileSync(path.join('tu-hoc', 'mo-rong', m.slug, 'index.html'), trangMoRong(m), 'utf8');
}

fs.mkdirSync('so-tay', { recursive: true });
fs.writeFileSync(path.join('so-tay', 'index.html'), trangSoTayIndex(), 'utf8');
for (const n of SO_TAY) {
  fs.mkdirSync(path.join('so-tay', n.slug), { recursive: true });
  fs.writeFileSync(path.join('so-tay', n.slug, 'index.html'), trangSoTay(n), 'utf8');
}

for (const p of TRANG) {
  fs.mkdirSync(p.slug, { recursive: true });
  fs.writeFileSync(path.join(p.slug, 'index.html'), trangDon(p), 'utf8');
}

// --- Ảnh chia sẻ ---
const stripHtml = s => String(s).replace(/<[^>]+>/g, '');
fs.mkdirSync('og', { recursive: true });
const anh = [
  { file: 'home.png', title: 'IT không khó. Chỉ cần được giải thích đúng.', sub: `${TERMS.length} thuật ngữ công nghệ giải thích bằng ví dụ đời thường.`, hinhKey: '_home' },
  { file: 'lo-trinh.png', title: 'Bạn đang ở mốc nào?', sub: 'Ba mốc học, đo bằng việc bạn làm được chứ không phải thời gian.', hinhKey: '_lo-trinh' },
  { file: 'so-sanh.png', title: 'Hay bị nhầm lẫn', sub: 'Mock hay Stub? Smoke hay Sanity? Trả lời thẳng trong một câu.', hinhKey: '_so-sanh' },
  ...TERMS.map(t => ({ file: `${slugify(t.name)}.png`, title: `${t.name} là gì?`, sub: t.brief, hinhKey: t.name })),
  ...SO_SANH.map(s => ({ file: `so-sanh-${s.slug}.png`, title: s.h1, sub: stripHtml(s.tldr), hinhKey: '_so-sanh' })),
  { file: 'so-tay.png', title: 'Sổ tay', sub: 'Lỗi thật gặp khi thực hành: máy báo gì, sửa thế nào, nhớ gì.', hinhKey: '_so-tay' },
  ...SO_TAY.map(n => ({ file: `so-tay-${n.slug}.png`, title: n.h1, sub: n.baiHoc.map(b => stripHtml(b.ten)).join(' · '), hinhKey: '_so-tay' })),
  { file: 'tu-hoc.png', title: 'Tự học', sub: 'Lộ trình từng bước, từ số 0, có việc để làm ngay.', hinhKey: '_tu-hoc' },
  ...SERIES_LIST.flatMap(s => [
    { file: `tu-hoc-${s.slug}.png`, title: s.ten, sub: s.mota, hinhKey: '_tu-hoc' },
    ...s.bai.map(b => ({ file: `${s.ogTien}${b.slug}.png`, title: `${nhanBai(b)} — ${b.title}`, sub: b.mota, hinhKey: '_tu-hoc' }))
  ]),
  ...MO_RONG.map(m => ({ file: `tu-hoc-mo-rong-${m.slug}.png`, title: m.title, sub: m.mota, hinhKey: '_tu-hoc' })),
  ...TRANG.map(p => ({ file: `${p.slug}.png`, title: p.title, sub: p.mota, hinhKey: '_home' }))
];
let thieuHinh = 0;
for (const a of anh) {
  if (!(a.hinhKey in HINH)) { thieuHinh++; console.warn('  chưa có hình cho:', a.hinhKey); }
  fs.writeFileSync(path.join('og', a.file), renderOG(a));
}

// --- Trang chủ: điền sẵn lưới thuật ngữ vào HTML ---
// Lưới do JS vẽ, nhưng crawler không chạy JS (OAI-SearchBot, nhiều bot khác)
// sẽ chỉ thấy một khung rỗng → trang chủ không link tới thuật ngữ nào. Điền sẵn
// đúng markup mà render() sinh ra; JS tải xong vẽ đè lên, người dùng không thấy khác.
const luoi = TERMS.map(t => `<a class="term" href="${OUT}/${slugify(t.name)}/" data-name="${esc(t.name)}"><div class="icon">${t.icon}</div><h4>${esc(t.name)}</h4><p>${esc(t.brief)}</p></a>`).join('');
const trangChu = fs.readFileSync('index.html', 'utf8');
const trangChuMoi = trangChu
  .replace(/<!--luoi-->[\s\S]*?<!--\/luoi-->/, () => `<!--luoi-->${luoi}<!--/luoi-->`)
  .replace(/<!--footer-->[\s\S]*?<!--\/footer-->/, () => `<!--footer-->${footer('')}<!--/footer-->`)
  .replace(/<!--so-luong-->[\s\S]*?<!--\/so-luong-->/, `<!--so-luong-->${TERMS.length} thuật ngữ<!--/so-luong-->`);
if (!trangChuMoi.includes(`<!--luoi-->${luoi}`)) throw new Error('index.html thiếu cặp <!--luoi--><!--/luoi--> trong #grid');
if (!trangChuMoi.includes(`<!--footer-->${footer('')}`)) throw new Error('index.html thiếu cặp <!--footer--><!--/footer-->');
fs.writeFileSync('index.html', trangChuMoi, 'utf8');

// --- Sitemap ---
// <lastmod> là ngày trang đó đổi thật, không phải ngày build: lấy ngày commit
// cuối của file HTML; file đang sửa dở (chưa commit) thì lấy hôm nay. Ngày tính
// theo UTC cho cả hai trường hợp. CI checkout nông (1 commit) nên vẫn bỏ qua
// sitemap.xml ở bước so sánh build — bản được deploy là bản đã commit từ máy.
const today = new Date().toISOString().slice(0, 10);
const git = cmd => { try { return execSync(`git ${cmd}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
// Dùng diff chứ không dùng status: status coi file chỉ khác CRLF/LF là "đã sửa".
const dangSua = new Set((git('diff --name-only HEAD') + git('ls-files --others --exclude-standard'))
  .split('\n').filter(Boolean));
const ngayCommit = new Map();
let ngay = null;
for (const dong of git('log --format=@%ct --name-only -- "*.html"').split('\n')) {
  if (dong.startsWith('@')) ngay = new Date(Number(dong.slice(1)) * 1000).toISOString().slice(0, 10);
  else if (dong && !ngayCommit.has(dong)) ngayCommit.set(dong, ngay);
}
const lastmod = url => {
  const file = url.slice(SITE.length) + 'index.html';
  return dangSua.has(file) ? today : (ngayCommit.get(file) || today);
};
const urls = [
  SITE,
  `${SITE}lo-trinh/`,
  `${SITE}so-sanh/`,
  ...SO_SANH.map(s => `${SITE}so-sanh/${s.slug}/`),
  `${SITE}tu-hoc/`,
  ...SERIES_LIST.flatMap(s => [`${SITE}tu-hoc/${s.slug}/`, ...s.bai.map(b => `${SITE}tu-hoc/${s.slug}/${b.slug}/`)]),
  ...MO_RONG.map(m => `${SITE}tu-hoc/mo-rong/${m.slug}/`),
  `${SITE}so-tay/`,
  ...SO_TAY.map(n => `${SITE}so-tay/${n.slug}/`),
  ...TERMS.map(t => `${SITE}${OUT}/${slugify(t.name)}/`),
  ...TRANG.map(p => `${SITE}${p.slug}/`)
];
fs.writeFileSync('sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${u}</loc><lastmod>${lastmod(u)}</lastmod></url>`).join('\n') +
  `\n</urlset>\n`, 'utf8');

fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`, 'utf8');

console.log(`Đã sinh ${written} trang thuật ngữ (${coChiTiet} bản 4 tầng, ${written - coChiTiet} bản gọn) + lộ trình + ${SO_SANH.length} so sánh + ${SO_TAY.length} sổ tay + ${BAI.length} bài tự học + ${MO_RONG.length} mở rộng, sitemap ${urls.length} URL.`);
console.log(`Ảnh chia sẻ: ${anh.length} ảnh trong og/${thieuHinh ? `, ${thieuHinh} ảnh dùng hình mặc định` : ''}.`);

/* TrustCheck trust & safety layer for the ROK marketplace.
   Adds seller verification, review authenticity, scam reports and moderation
   to all three workspaces: Client/Buyer, Business/Seller and Admin.
   Uses the marketplace helpers from rok.js (I, esc, btn, tag, heading, section, openModal, go, S…)
   and the engine from analysis.js (computeTrust, analyzeReviews, checkUrl, checkMessage…). */

Object.assign(icons, {
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4m0 3h.01"/>',
  star: '<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14 10h4m-4 3h3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7m-7 4h5"/>',
});

/* ================= trust data ================= */

const TRUST_KEY = 'rokme.trust.v3';
const USER_KEY = 'rokme.user.v1';
const MY_SHOP = 1; // the Business/Seller workspace is MotoParts KH

function loadTrust() {
  try {
    const d = JSON.parse(localStorage.getItem(TRUST_KEY));
    if (d && Array.isArray(d.sellers)) { d.verifications ??= []; return d; }
  } catch { /* fall back to seed */ }
  return makeSeed();
}
let TDB = loadTrust();
function saveTrust() {
  try { localStorage.setItem(TRUST_KEY, JSON.stringify(TDB)); } catch { notify('Storage limit reached; changes remain in this session.'); }
}
function resetTrust() { TDB = makeSeed(); S.shops.forEach(syncShopTrust); saveTrust(); }

// UI state for trust pages
const T = { id: null, tab: 'reviews', filter: 'all', mode: 'link', result: null, input: '', cat: 'all', q: '', reportFor: null, done: null, status: 'pending' };

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fmtDate = d => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const money = n => '$' + Number(n || 0).toLocaleString();
const starsHtml = n => `<span class="tstars" aria-label="${n} out of 5 stars">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span>`;
const initials = name => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const findSeller = id => TDB.sellers.find(t => t.id === id);
const sellerOfShop = id => TDB.sellers.find(t => t.rokShop === id);
const shopOfSeller = t => (t && t.rokShop ? S.shops.find(s => s.id === t.rokShop) : null);
const mySeller = () => sellerOfShop(MY_SHOP);
const allReports = () => TDB.sellers.flatMap(t => t.reports.map(r => ({ ...r, seller: t })));
const sellerPic = (t, small = false) => {
  const shop = shopOfSeller(t);
  return shop ? avatar(shop.initial, shop.color, small) : `<span class="avatar ${small ? 'small' : ''} has-pic">${shopPic(t.name, iconForCategory(t.category))}</span>`;
};
const reviewerPic = r => `<span class="avatar small has-pic">${r.author === 'My account' ? picFor('ME') : personPic(r.author, { g: r.g })}</span>`;
const khName = kh => kh ? ` <span class="kh">${esc(kh)}</span>` : '';
const levelTag = lv => tag(lv.label, lv.key === 'good' ? '' : lv.key === 'warn' ? 'orange' : 'red');

function userAgeDays() {
  let u = null;
  try { u = JSON.parse(localStorage.getItem(USER_KEY)); } catch { /* ignore */ }
  if (!u) { u = { since: new Date().toISOString() }; try { localStorage.setItem(USER_KEY, JSON.stringify(u)); } catch { /* ignore */ } }
  return Math.floor((Date.now() - new Date(u.since)) / 864e5);
}

/* ================= marketplace hooks (called from rok.js) ================= */

function syncShopTrust(shop) {
  const t = sellerOfShop(shop.id);
  if (!t) return;
  t.verification.business = shop.status === 'Verified';
  saveTrust();
}
function shopScore(id) { const t = sellerOfShop(id); return t ? computeTrust(t).score : '—'; }
function shopTrustBadge(id) {
  const t = sellerOfShop(id);
  if (!t) return '';
  const c = computeTrust(t);
  return `<span class="tscore ${c.level.key}" title="TrustCheck trust score: ${c.level.label}">${I('shield')}${c.score}</span>`;
}
function openShopTrust(id) { const t = sellerOfShop(id); if (t) openSeller(t.id); }
function openSeller(id) { T.id = id; T.tab = 'reviews'; T.filter = 'all'; go('trust-profile'); }

const trustNavs = {
  buyer: [['trust', 'shield', 'Check a seller'], ['checker', 'link', 'Scam checker'], ['alerts', 'alert', 'Scam alerts'], ['report-scam', 'flag', 'Report a scam'], ['safety', 'help', 'Safety tips']],
  seller: [['my-trust', 'shield', 'Trust & reviews'], ['checker', 'link', 'Scam checker'], ['alerts', 'alert', 'Scam alerts'], ['report-scam', 'flag', 'Report a scam']],
  admin: [['admin-scams', 'alert', 'Scam reports'], ['admin-reviews', 'star', 'Fake reviews'], ['admin-trust', 'shield', 'Seller trust']],
};
const MOBILE = {
  buyer: [['feed'], ['trust', 'Trust'], ['new'], ['chat'], ['more']],
  seller: [['seller', 'Shop'], ['feed', 'Demand'], ['my-trust', 'Trust'], ['chat'], ['more']],
  admin: [['admin'], ['admin-scams', 'Scams'], ['admin-shops', 'Business'], ['admin-reviews', 'Reviews'], ['more']],
};
function permittedNav(groups) {
  const roles = window.trustCheckAccount.guest ? ['buyer'] : [S.role, ...Object.keys(groups).filter(role => role !== S.role)];
  const entries = new Map();
  for (const role of roles) {
    for (const item of groups[role] || []) {
      const [page] = item;
      if (page === 'settings' && role !== S.role && !hasPermission('shop:profile')) continue;
      if (!entries.has(page) && canOpenPage(page)) entries.set(page, item);
    }
  }
  return Array.from(entries.values());
}
const allNav = () => [...permittedNav(navs), ...permittedNav(trustNavs)];

function navCount(p) {
  let n = 0;
  if (p === 'admin-scams') n = allReports().filter(r => r.status === 'pending').length;
  if (p === 'admin-reviews') n = flaggedReviews().length;
  if (p === 'my-trust') n = (mySeller()?.reports || []).filter(r => r.status !== 'rejected' && !r.response).length;
  return n;
}
function mobileNav() {
  return (MOBILE[S.role] || MOBILE.buyer).filter(([page]) =>
    page === 'more' || (page === 'new' ? hasPermission('requests:own') : canOpenPage(page))).map(([p, short]) => {
    if (p === 'new') return ['new', 'plus', 'New'];
    if (p === 'more') return ['settings-mobile', 'settings', 'More'];
    const n = allNav().find(x => x[0] === p);
    return [p, n[1], short || n[2]];
  });
}
function allPagesMenu() {
  return `<div><label>Go to</label><div class="pagegrid">${allNav().map(([p, i, n]) => btn(n, `closeModal();go('${p}')`, i, 'small')).join('')}</div></div>`;
}

/* ================= shared components ================= */

function ring(score, key, size = 120) {
  const r = 52, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  return `<svg class="tring ${key}" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Trust score ${score} out of 100">
    <circle cx="60" cy="60" r="${r}" class="track"/><circle cx="60" cy="60" r="${r}" class="val" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="64" class="num">${score}</text><text x="60" y="84" class="sub">/ 100</text></svg>`;
}

function sellerRow(t) {
  const c = computeTrust(t);
  const where = t.rokShop ? 'TrustCheck marketplace shop' : (normHost(t.website) || t.social || t.phone || 'Online seller');
  return `<button class="tseller" onclick="openSeller('${t.id}')">${ring(c.score, c.level.key, 54)}
    <span class="info"><strong>${esc(t.name)} ${levelTag(c.level)}</strong>
    ${t.kh ? `<small class="kh">${esc(t.kh)}</small>` : ''}
    <small>${esc(t.category || 'Online seller')} · ${esc(where)}</small>
    <small>${c.stats.total} reviews · ${c.stats.suspicious} look fake · ${c.stats.verifiedReports + c.stats.pendingReports} scam reports</small></span>${I('chevron')}</button>`;
}

function alertRow(r) {
  return `<button class="side-item talert" onclick="T.id='${r.seller.id}';T.tab='reports';T.filter='all';go('trust-profile')">
    ${sellerPic(r.seller, true)}
    <span class="info"><strong>${esc(r.seller.name)} ${tag(REPORT_CATEGORIES[r.category] || r.category, 'blue')}</strong><small class="clamp">${esc(r.description)}</small></span>
    <small class="nowrap">${fmtDate(r.date)}${r.amount ? '<br>' + money(r.amount) : ''}</small></button>`;
}

function profileHeader(t, c, actions) {
  const v = t.verification || {};
  const shop = shopOfSeller(t);
  const vb = (ok, label, icon) => `<span class="vbadge ${ok ? 'ok' : 'no'}">${I(ok ? 'check' : 'x')}${label}</span>`;
  return `<div class="panel pad tprofile">
    <div class="tprofile-ring">${ring(c.score, c.level.key, 128)}<small class="muted">TrustCheck trust score</small></div>
    <div class="tprofile-info">
      <div class="trow">${sellerPic(t)}<div><h1>${esc(t.name)}</h1>${t.kh ? `<div class="kh">${esc(t.kh)}</div>` : ''}</div>${levelTag(c.level)}${shop ? tag('MARKETPLACE SHOP', 'blue') : ''}</div>
      <p class="muted tverdict">${c.level.summary}</p>
      <div class="tfacts">
        ${t.category ? `<span><small>Category</small>${esc(t.category)}</span>` : ''}
        ${t.area ? `<span><small>Location</small>${esc(t.area)}</span>` : ''}
        ${t.website ? `<span><small>Website</small>${esc(normHost(t.website))}</span>` : ''}
        ${t.social ? `<span><small>Social</small>${esc(t.social)}</span>` : ''}
        ${t.phone ? `<span><small>Phone</small>${esc(t.phone)}</span>` : ''}
        ${shop ? `<span><small>Distance</small>${esc(shop.distance)}</span>` : ''}
        <span><small>On record</small>${t.yearsActive >= 1 ? Math.floor(t.yearsActive) + '+ years' : t.yearsActive > 0 ? 'Under a year' : 'Newly listed'}</span>
      </div>
      <div class="tbadges">${vb(v.business, 'Business registered')}${vb(v.identity, 'Owner ID verified')}${vb(v.contact, 'Contact verified')}${vb(t.secureCheckout, 'Secure checkout')}${vb(t.returnPolicy, 'Return policy')}</div>
      ${actions ? `<div class="tactions">${actions}</div>` : ''}
    </div></div>`;
}

function factorsPanel(c) {
  return `<div class="panel pad">${section('Why this score')}
    <ul class="tfactors">${c.factors.map(f => `<li><b class="${f.pts > 0 ? 'pos' : f.pts < 0 ? 'neg' : 'zero'}">${f.pts > 0 ? '+' : ''}${f.pts}</b><span><strong>${esc(f.label)}</strong><small>${esc(f.detail)}</small></span></li>`).join('')}</ul>
    <small class="muted">Every seller starts at 40.${c.capped ? ' Capped at 25 because of 3+ confirmed scam reports.' : ''}</small></div>`;
}

function authenticityPanel(c) {
  const st = c.stats, pct = n => st.total ? (n / st.total * 100).toFixed(1) : 0;
  return `<div class="panel pad">${section('Review authenticity')}
    ${st.total ? `<div class="tcompare"><div><b>${st.avgAll.toFixed(1)}★</b><small>All reviews</small></div>${I('arrow')}<div><b>${st.avgGenuine ? st.avgGenuine.toFixed(1) + '★' : '—'}</b><small>Without fake reviews</small></div></div>
    <div class="tstack" role="img" aria-label="${st.authentic} authentic, ${st.unverified} unverified, ${st.suspicious} likely fake"><i class="good" style="width:${pct(st.authentic)}%"></i><i class="warn" style="width:${pct(st.unverified)}%"></i><i class="bad" style="width:${pct(st.suspicious)}%"></i></div>
    <ul class="tlegend"><li><i class="good"></i>${st.authentic} authentic <span class="muted">(proof of purchase, no red flags)</span></li><li><i class="warn"></i>${st.unverified} unverified</li><li><i class="bad"></i>${st.suspicious} likely fake</li></ul>`
    : '<p class="muted">No reviews yet.</p>'}
    ${st.moneyLost ? `<div class="tloss">${I('alert')}Shoppers report losing <strong>${money(st.moneyLost)}</strong> to this seller.</div>` : ''}</div>`;
}

const VERDICT = { authentic: ['Authentic', ''], unverified: ['Unverified', 'orange'], suspicious: ['Likely fake', 'red'] };

function reviewItem(r, t, mode) {
  const [label, color] = VERDICT[r.verdict];
  let actions = '';
  if (mode === 'admin' && canAdminEdit('admin:review-reviews')) actions = btn('Remove review', `modReview('${t.id}','${r.id}','remove')`, 'trash', 'small danger') + (r.verdict !== 'authentic' ? btn('Mark genuine', `modReview('${t.id}','${r.id}','approve')`, 'check', 'small') : '');
  if (mode === 'owner' && !r.reply) actions = btn('Reply publicly', `replyModal('${t.id}','${r.id}','review')`, 'reply', 'small');
  return `<article class="treview ${r.verdict}">
    <div class="trow">${reviewerPic(r)}<strong>${esc(r.author)}</strong>${khName(r.authorKh)}${starsHtml(r.rating)}<small class="muted">${fmtDate(r.date)}</small>${tag(label, color)}${r.verifiedPurchase ? tag('PROOF OF PURCHASE', 'blue') : ''}${r.approved ? tag('CHECKED BY MODERATOR') : ''}</div>
    <p>${esc(r.text)}</p>
    ${r.flags.length ? `<ul class="tflags">${r.flags.map(f => `<li>${I('alert')}${esc(f)}</li>`).join('')}</ul>` : ''}
    ${r.reply ? `<div class="treply"><strong>Response from ${esc(t.name)}</strong>${esc(r.reply.text)}</div>` : ''}
    ${actions ? `<div class="tactions">${actions}</div>` : ''}</article>`;
}

function reportItem(r, t, mode) {
  const st = r.status === 'verified' ? tag('CONFIRMED BY MODERATORS', 'red') : r.status === 'rejected' ? tag('REJECTED') : tag('UNDER REVIEW', 'orange');
  let actions = '';
  if (mode === 'admin' && canAdminEdit('admin:review-scams')) actions = r.status === 'pending'
    ? btn('Confirm scam', `modReport('${t.id}','${r.id}','verified')`, 'check', 'small danger') + btn('Reject', `modReport('${t.id}','${r.id}','rejected')`, 'x', 'small')
    : btn('Reopen', `modReport('${t.id}','${r.id}','pending')`, 'reply', 'small');
  if (mode === 'owner' && !r.response && r.status !== 'rejected') actions = btn('Respond', `replyModal('${t.id}','${r.id}','report')`, 'reply', 'small');
  return `<article class="treview ${r.status === 'rejected' ? 'dim' : ''}">
    <div class="trow">${tag(REPORT_CATEGORIES[r.category] || r.category, 'blue')}${st}<small class="muted">${fmtDate(r.date)}</small></div>
    <p>${esc(r.description)}</p>
    <small class="muted">${r.amount ? `Lost ${money(r.amount)} · ` : ''}Paid by ${esc(r.payment || 'N/A')} · Reported by ${esc(r.reporter || 'Community member')}${r.evidence?.length ? ` · ${r.evidence.length} evidence file${r.evidence.length > 1 ? 's' : ''}` : ''}</small>
    ${r.response ? `<div class="treply"><strong>Seller's response</strong>${esc(r.response.text)}</div>` : ''}
    ${actions ? `<div class="tactions">${actions}</div>` : ''}</article>`;
}

function feedbackPanel(t, c, mode) {
  const reviews = c.reviews.filter(r => T.filter === 'all' || r.verdict === T.filter).sort((a, b) => b.date.localeCompare(a.date));
  const reports = [...t.reports].sort((a, b) => b.date.localeCompare(a.date));
  const tabBtn = (k, l) => `<button class="chip ${T.tab === k ? 'active' : ''}" onclick="T.tab='${k}';renderPage()">${l}</button>`;
  const fBtn = (k, l) => `<button class="chip ${T.filter === k ? 'active' : ''}" onclick="T.filter='${k}';renderPage()">${l}</button>`;
  return `<div class="panel pad">
    <div class="tabs">${tabBtn('reviews', `Reviews (${c.stats.total})`)}${tabBtn('reports', `Scam reports (${t.reports.length})`)}</div>
    ${T.tab === 'reviews'
      ? `<div class="tabs tsub">${fBtn('all', 'All')}${fBtn('authentic', 'Authentic')}${fBtn('unverified', 'Unverified')}${fBtn('suspicious', 'Likely fake')}</div>
         ${reviews.length ? reviews.map(r => reviewItem(r, t, mode)).join('') : '<p class="muted tpad">No reviews in this group.</p>'}`
      : reports.length ? reports.map(r => reportItem(r, t, mode)).join('') : '<p class="muted tpad">No scam reports for this seller.</p>'}
  </div>`;
}

/* ================= BUYER: check a seller ================= */

function sellerMatches(t, n) {
  const handle = n.replace(/^@/, ''), host = normHost(n), digits = n.replace(/\D/g, '');
  return t.name.toLowerCase().includes(n) ||
    (t.website && normHost(t.website).includes(host)) ||
    (t.social && t.social.toLowerCase().includes(handle)) ||
    (digits.length >= 6 && t.phone && t.phone.replace(/\D/g, '').includes(digits)) ||
    (t.category && t.category.toLowerCase().includes(n));
}
function trustLookup(q) {
  T.q = q.trim();
  const hits = T.q ? TDB.sellers.filter(t => sellerMatches(t, T.q.toLowerCase())) : [];
  if (hits.length === 1) openSeller(hits[0].id); else renderPage();
}
function trustSearch(e) { e.preventDefault(); trustLookup(new FormData(e.target).get('q') || ''); }

function trustHome() {
  const q = (T.q || query).trim().toLowerCase();
  const list = TDB.sellers.filter(t => !q || sellerMatches(t, q)).sort((a, b) => computeTrust(b).score - computeTrust(a).score);
  const reports = allReports().filter(r => r.status !== 'rejected');
  const fake = TDB.sellers.reduce((n, t) => n + computeTrust(t).stats.suspicious, 0);
  const lost = reports.reduce((n, r) => n + (Number(r.amount) || 0), 0);
  const latest = [...reports].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const market = list.filter(t => t.rokShop), other = list.filter(t => !t.rokShop);
  return heading('Check a seller before you pay.', 'Search any shop, social media seller, website or phone number to see its trust score, genuine reviews and scam reports.') +
  `<div class="panel pad tsearch">
    <form onsubmit="trustSearch(event)"><input class="field" name="q" value="${esc(T.q)}" placeholder="Seller name, website, phone or @handle" aria-label="Seller to check"><button class="btn primary" type="submit">${I('search')}Check seller</button></form>
    <div class="tabs"><span class="muted">Try:</span>${['Deal Khmer 24h', 'sovanngadget.com', '@sneakerpp168', '+855 70 000 789'].map(x => `<button class="chip" onclick="trustLookup('${x}')">${x}</button>`).join('')}${T.q ? `<button class="chip" onclick="T.q='';renderPage()">${I('x')}Clear</button>` : ''}</div>
  </div>
  <div class="statgrid">${stat('Sellers tracked', TDB.sellers.length, 'store', 'Marketplace + online')}${stat('Scam reports', reports.length, 'flag', 'From the community')}${stat('Fake reviews flagged', fake, 'star', 'Excluded from ratings')}${stat('Losses reported', money(lost), 'wallet', 'By shoppers')}</div>
  <div class="layout"><div class="stack">
    ${q && !list.length ? `<div class="panel pad tnotfound">${I('alert')}<div><h3>No record of “${esc(T.q || query)}”</h3>
      <p class="muted">No record doesn't mean safe. Scam shops change names often, so a seller with no history deserves extra care: pay through a protected checkout, never send a deposit by bank transfer, crypto or gift card.</p>
      <div class="tactions">${btn('Check it as a link', `T.mode='link';T.input=T.q;runCheckNow()`, 'link', 'small')}${btn('Report this seller', `goReport(null)`, 'flag', 'small danger')}</div></div></div>` : ''}
    ${market.length ? `<div class="panel pad">${section('TrustCheck marketplace shops', `<small class="muted">${market.length}</small>`)}${market.map(sellerRow).join('')}</div>` : ''}
    ${other.length ? `<div class="panel pad">${section('Other online sellers', `<small class="muted">${other.length}</small>`)}${other.map(sellerRow).join('')}</div>` : ''}
  </div>
  <aside class="stack right-rail">
    <div class="panel pad">${section('Latest scam alerts', `<button class="link" onclick="go('alerts')">See all</button>`)}${latest.map(alertRow).join('') || '<p class="muted">No reports yet.</p>'}</div>
    <div class="panel pad"><div class="eyebrow" style="color:var(--accent)">How trust scores work</div><h2 style="margin:9px 0">Verified, genuine, reported.</h2>
      <p class="muted" style="font-size:12px;line-height:1.7">Each seller starts at 40. Verified business, ID and contact details, secure checkout and genuine reviews raise it. Fake-looking reviews and scam reports lower it. Every point is explained on the seller's profile.</p></div>
  </aside></div>`;
}

function trustProfile() {
  const t = findSeller(T.id);
  if (!t) return empty('Seller not found', 'It may have been removed.');
  const c = computeTrust(t);
  const shop = shopOfSeller(t);
  const back = S.role === 'admin' ? 'admin-trust' : S.role === 'seller' ? 'my-trust' : 'trust';
  let actions = '';
  if (hasPermission('reviews:create')) actions = btn('Write a review', `reviewModal('${t.id}')`, 'star', 'primary') + btn('Report this seller', `goReport('${t.id}')`, 'flag', 'danger') + (shop ? btn('Message shop', `openChat(${shop.id})`, 'message') : '');
  const mode = hasPermission('marketplace:moderate') ? 'admin' : (S.role === 'seller' && shop?.id === MY_SHOP) ? 'owner' : 'public';
  return `<div class="tback">${btn('Back', `go('${back}')`, 'back', 'ghost small')}</div>` +
    profileHeader(t, c, actions) +
    `<div class="tgrid2">${factorsPanel(c)}${authenticityPanel(c)}</div>` +
    feedbackPanel(t, c, mode);
}

function reviewModal(id) { if (!hasPermission('reviews:create')) return;
  const t = findSeller(id);
  openModal(`Review ${esc(t.name)}`, `<form onsubmit="submitReview(event,'${id}')" oninput="reviewHint('${id}')" id="reviewForm">
    <div class="formrow"><label>Your rating *</label><div class="tstar-input">${[5, 4, 3, 2, 1].map(n => `<input type="radio" id="st${n}" name="rating" value="${n}" ${n === 5 ? 'required' : ''}><label for="st${n}" title="${n} star${n > 1 ? 's' : ''}">★</label>`).join('')}</div></div>
    <div class="formrow"><label for="rvName">Your name *</label><input class="field" id="rvName" name="author" required maxlength="40" value="My account"></div>
    <div class="formrow"><label for="rvText">Your experience *</label><textarea class="field" id="rvText" name="text" rows="4" required minlength="15" maxlength="1000" placeholder="What did you buy? Did it match the description? How was delivery and support?"></textarea><small class="thint" id="rvHint"></small></div>
    <div class="formrow"><label for="rvOrder">Order or receipt number</label><input class="field" id="rvOrder" name="order" maxlength="40" placeholder="e.g. MP-204881 or ABA reference"><small>Adds a "proof of purchase" label. In a live version this would be confirmed with the shop.</small></div>
    <button class="btn primary" style="width:100%" type="submit">${I('send')} Post review</button></form>`);
}
function draftReview(form) {
  return { id: 'draft', author: form.author.value, rating: Number(form.rating.value) || 0, text: form.text.value, date: today(), accountAgeDays: userAgeDays() };
}
function reviewHint(id) {
  const form = $('#reviewForm'), t = findSeller(id), hint = $('#rvHint');
  if (!form || form.text.value.trim().length < 5) { hint.textContent = ''; return; }
  const d = draftReview(form);
  const flags = reviewFlags(d, [...t.reviews, d]).filter(f => !f.startsWith('Posted from'));
  hint.textContent = flags.length ? `Tip: this may be flagged as low-trust (${flags.join('; ')}). Add specific details to help other shoppers.` : '';
}
function submitReview(e, id) { if (!hasPermission('reviews:create')) return;
  e.preventDefault();
  const form = e.target, t = findSeller(id);
  t.reviews.push({ ...draftReview(form), id: uid(), author: form.author.value.trim(), text: form.text.value.trim(), verifiedPurchase: /^[A-Z0-9][A-Z0-9-]{4,}$/i.test(form.order.value.trim()) });
  saveTrust(); closeModal(); T.tab = 'reviews'; T.filter = 'all'; render();
  const v = analyzeReviews(t.reviews).at(-1).verdict;
  notify(v === 'authentic' ? 'Review posted and marked authentic' : v === 'suspicious' ? 'Review posted, but flagged as low-trust' : 'Review posted as unverified. Add an order number for proof of purchase.');
}

/* ================= BUYER/SELLER: scam checker ================= */

const CHECK_EXAMPLES = {
  link: ['http://dealkhmer24h.xyz', 'http://cheapphone-kh-outlet.top/iphone-15-80off', 'https://sovanngadget.com'],
  message: ['iPhone 15 Pro ថ្មី បញ្ចុះតម្លៃ 80% ថ្ងៃនេះតែប៉ុណ្ណោះ នៅសល់តែ 2 គ្រឿង។ សូមកក់ប្រាក់ $50 តាម ABA មុន ឬបង់ USDT ក៏បាន។ Add Telegram ដើម្បីទិញក្រៅ page។ មិនអាចប្តូរ ឬសងប្រាក់វិញទេ។',
    'បង ខ្ញុំបានផ្ទេរប្រាក់រួចហើយ នេះ screenshot KHQR។ សូមផ្ញើលេខកូដ OTP ដែលបងទទួលបាន ដើម្បីបញ្ជាក់ការបង់ប្រាក់ ហើយដឹកទំនិញមកភ្លាម។',
    'សួស្តីបង ទំនិញមានក្នុងស្តុក។ អាចមកយកនៅហាងបាន ឬបង់តាម KHQR ពេលទទួលទំនិញ។ Delivery in Phnom Penh is 6,000 riel.'],
};
function runCheckNow() {
  T.result = T.mode === 'link' ? checkUrl(T.input, TDB.sellers) : checkMessage(T.input);
  if (S.page !== 'checker') go('checker'); else renderPage();
}
function runCheck(e) { e.preventDefault(); T.input = new FormData(e.target).get('v') || ''; runCheckNow(); }
function setCheckMode(m) { T.mode = m; T.result = null; T.input = ''; renderPage(); }

function checkerPage() {
  const isLink = T.mode === 'link', r = T.result;
  const exampleBtns = CHECK_EXAMPLES[T.mode].map((x, i) => `<button class="chip" type="button" onclick="T.input=CHECK_EXAMPLES[T.mode][${i}];runCheckNow()">${isLink ? esc(x) : ['Fake phone deal', 'Fake KHQR + OTP', 'Normal shop reply'][i]}</button>`).join('');
  const field = isLink
    ? `<input class="field" name="v" value="${esc(T.input)}" placeholder="e.g. https://shop-example.xyz/sale" inputmode="url" required aria-label="Website link">`
    : `<textarea class="field" name="v" rows="5" required placeholder="Paste what the seller or buyer wrote to you…" aria-label="Message text">${esc(T.input)}</textarea>`;
  return heading('Scam checker', S.role === 'seller' ? 'Fake buyers use scam links and payment tricks too. Check before you ship.' : "Paste a shop's website link or a message a seller sent you. We'll point out the warning signs.") +
  `<div class="tabs" style="margin-bottom:14px"><button class="chip ${isLink ? 'active' : ''}" onclick="setCheckMode('link')">${I('link')} Check a link</button><button class="chip ${!isLink ? 'active' : ''}" onclick="setCheckMode('message')">${I('message')} Check a message</button></div>
  <div class="tgrid2 wide"><div class="stack">
    <div class="panel pad"><form onsubmit="runCheck(event)" class="tcheckform">${field}<button class="btn primary" type="submit">${I('search')}${isLink ? 'Check link' : 'Check message'}</button></form>
      <div class="tabs" style="margin-top:12px"><span class="muted">Examples:</span>${exampleBtns}</div></div>
    ${r ? checkResult(r) : ''}
  </div>
  <div class="panel pad">${section(isLink ? 'What we look for' : 'Red flags we detect')}
    <ul class="tchecklist">${(isLink
      ? ['Look-alike brand names such as amaz0n or paypa1', 'Cheap domain endings used by short-lived scam shops', 'Missing HTTPS, raw IP addresses and disguised characters', 'Bait words like "free", "giveaway" and "verify"', 'Whether the site belongs to a seller with reports']
      : ['Payment by gift card, crypto or wire transfer', 'Moving the chat to WhatsApp or Telegram', 'Deposits, upfront payments and surprise customs fees', 'Requests for OTP, PIN or CVV codes', 'Pressure tactics and unrealistic discounts']).map(x => `<li>${I('check')}${x}</li>`).join('')}</ul></div>
  </div>`;
}
function checkResult(r) {
  if (r.error) return `<div class="panel pad"><p class="tbad">${esc(r.error)}</p></div>`;
  return `<div class="panel pad tresult ${r.level.key}">
    <div class="tresult-head"><div><small class="muted">${esc(r.host || 'Message check')}</small><h2>${esc(r.level.label)}</h2></div><b>${r.risk}<small>/100 risk</small></b></div>
    <div class="tmeter"><i class="${r.level.key}" style="width:${Math.max(4, r.risk)}%"></i></div>
    ${r.seller ? `<button class="side-item tmatch" onclick="openSeller('${r.seller.id}')">${I('shield')}<span class="info"><strong>Matches seller ${esc(r.seller.name)}</strong><small>Trust score ${r.seller.score} · ${r.seller.level.label}</small></span>${I('chevron')}</button>` : ''}
    ${r.flags.length ? `<h3>Warning signs</h3><ul class="tflags big">${[...r.flags].sort((a, b) => b.weight - a.weight).map(f => `<li>${I('alert')}${esc(f.msg)}</li>`).join('')}</ul>` : '<p class="muted">No common warning signs found. That is not a guarantee, so still pay with a protected method.</p>'}
    ${r.good?.length ? `<h3>Good signs</h3><ul class="tgoods">${r.good.map(g => `<li>${I('check')}${esc(g)}</li>`).join('')}</ul>` : ''}
    ${r.level.key !== 'good' ? `<div class="tactions">${btn('Report this scam', `goReport(null)`, 'flag', 'danger small')}${btn('What to do next', `go('safety')`, 'help', 'small')}</div>` : ''}
  </div>`;
}

/* ================= BUYER: report a scam ================= */

function goReport(id) { T.reportFor = id; T.done = null; go('report-scam'); }

function reportPage() {
  if (T.done) { const d = T.done; return reportSuccess(findSeller(d)); }
  const t = findSeller(T.reportFor);
  const name = t ? t.name : (T.q || '');
  const site = t ? (normHost(t.website) || t.social || t.phone || '') : (T.mode === 'link' && T.result?.host) || '';
  return heading('Report a scam', "Your report warns other shoppers and lowers the seller's trust score while moderators review it. Never include card numbers or passwords.") +
  `<div class="tgrid2 wide"><form class="panel pad" onsubmit="submitReport(event)" novalidate id="reportForm">
    <div class="formgrid"><div class="formrow"><label for="rpName">Seller or shop name *</label><input class="field" id="rpName" name="name" list="sellerList" value="${esc(name)}" placeholder="e.g. Deal Khmer 24h" required>
      <datalist id="sellerList">${TDB.sellers.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist></div>
      <div class="formrow"><label for="rpSite">Website, social handle or phone</label><input class="field" id="rpSite" name="site" value="${esc(site)}" placeholder="Facebook page, @Telegram, website or phone"></div></div>
    <div class="formrow"><label>What happened? *</label><div class="tradios">${Object.entries(REPORT_CATEGORIES).map(([k, l]) => `<label class="tradio"><input type="radio" name="category" value="${k}"> ${l}</label>`).join('')}</div></div>
    <div class="formgrid t3"><div class="formrow"><label for="rpPay">How did you pay?</label><select class="field" id="rpPay" name="payment">${['ABA / KHQR transfer', 'ACLEDA transfer', 'Wing', 'Other bank transfer', 'Cash on delivery', 'Card', 'Crypto', 'Gift card', 'Did not pay', 'Other'].map(p => `<option>${p}</option>`).join('')}</select></div>
      <div class="formrow"><label for="rpAmt">Amount lost (USD)</label><input class="field" id="rpAmt" name="amount" type="number" min="0" step="0.01" placeholder="0"></div>
      <div class="formrow"><label for="rpDate">Date</label><input class="field" id="rpDate" name="date" type="date" max="${today()}" value="${today()}"></div></div>
    <div class="formrow"><label for="rpDesc">Describe what happened *</label><textarea class="field" id="rpDesc" name="description" rows="5" placeholder="What did they advertise, what did they ask you to do, and what went wrong? (at least 30 characters)"></textarea></div>
    <label class="upload" for="rpFiles">${I('image')}<div>Attach evidence: chat screenshots, receipts, listings</div><small id="rpFileNames">Only file names are kept in this demo; nothing is uploaded.</small></label>
    <input id="rpFiles" name="files" type="file" accept="image/*,.pdf" multiple hidden onchange="$('#rpFileNames').textContent=[...this.files].map(f=>f.name).join(', ')||'No files chosen'">
    <label class="tcheck"><input type="checkbox" name="confirm"> I confirm this report is truthful and based on my own experience.</label>
    <p class="tbad" id="rpError" hidden></p>
    <button class="btn danger tsolid" type="submit">${I('flag')} Submit report</button>
  </form>
  <div class="panel pad">${section('Before you report')}<ul class="tchecklist">
    <li>${I('check')}Include the exact shop name and the link or number you used to contact them.</li>
    <li>${I('check')}Describe what was promised and what actually happened.</li>
    <li>${I('check')}Screenshots of chats and payment receipts help moderators confirm the report faster.</li>
    <li>${I('check')}Confirmed reports lower a seller's score more than reports under review.</li></ul></div></div>`;
}

function submitReport(e) { if (!hasPermission('reports:create')) return;
  e.preventDefault();
  const form = e.target, f = new FormData(form), err = $('#rpError');
  const name = String(f.get('name') || '').trim(), desc = String(f.get('description') || '').trim();
  const missing = [];
  if (!name) missing.push('the seller name');
  if (!f.get('category')) missing.push('what happened');
  if (desc.length < 30) missing.push('a description of at least 30 characters');
  if (!f.get('confirm')) missing.push('the confirmation tick box');
  if (missing.length) { err.textContent = 'Please add ' + missing.join(', ') + '.'; err.hidden = false; return; }
  const site = String(f.get('site') || '').trim();
  let t = TDB.sellers.find(x => x.name.toLowerCase() === name.toLowerCase()) ||
    (site && TDB.sellers.find(x => (x.website && normHost(x.website) === normHost(site)) || (x.social && x.social.toLowerCase() === site.toLowerCase())));
  if (!t) {
    let id = normalizeText(name).replace(/ /g, '-').slice(0, 40) || 'seller';
    while (findSeller(id)) id += '-' + Math.random().toString(36).slice(2, 5);
    t = { id, name, category: '', website: '', phone: '', social: '', yearsActive: 0, verification: { business: false, identity: false, contact: false }, secureCheckout: false, returnPolicy: false, reviews: [], reports: [] };
    if (site.startsWith('@')) t.social = site;
    else if (/^\+?[\d\s()-]{6,}$/.test(site)) t.phone = site;
    else if (site) t.website = /^https?:\/\//i.test(site) ? site : 'http://' + site;
    TDB.sellers.push(t);
  }
  t.reports.push({
    id: uid(), category: f.get('category'), description: desc,
    amount: f.get('payment') === 'Did not pay' ? 0 : Math.max(0, Number(f.get('amount')) || 0),
    payment: f.get('payment'), date: f.get('date') || today(), status: 'pending', reporter: 'You',
    evidence: [...form.files.files].map(x => x.name),
  });
  saveTrust(); T.done = t.id; render(); window.scrollTo(0, 0);
  notify('Report submitted. Thank you for warning others.');
}

function reportSuccess(t) {
  T.done = null;
  return heading('Thank you, your report was submitted', `It is listed on ${esc(t.name)}'s profile as "Under review" and already counts toward their trust score.`) +
  `<div class="tgrid2 wide"><div class="panel pad">${section('If you lost money, act now')}
    <ol class="tsteps"><li><strong>Call your bank or card issuer immediately.</strong> Ask for a chargeback or to freeze the transfer. Hours matter.</li>
    <li><strong>Report the account</strong> to the marketplace or social network so they can suspend it.</li>
    <li><strong>Save everything:</strong> chat screenshots, receipts, the profile link and transaction IDs.</li>
    <li><strong>File a police or cybercrime report</strong>, which banks often need for refunds.</li>
    <li><strong>Watch for "recovery" scams.</strong> Nobody legitimate charges a fee to get your money back.</li></ol>
    <div class="tactions">${btn('View seller profile', `T.id='${t.id}';T.tab='reports';T.filter='all';go('trust-profile')`, 'shield', 'primary')}${btn('Report another', `goReport(null)`, 'flag')}</div></div>
    ${sellerRow(t).replace('class="tseller"', 'class="tseller panel pad"')}</div>`;
}

/* ================= scam alerts & safety ================= */

function alertsPage() {
  const list = allReports().filter(r => r.status !== 'rejected' && (T.cat === 'all' || r.category === T.cat)).sort((a, b) => b.date.localeCompare(a.date));
  const ranked = TDB.sellers.filter(t => t.reports.some(r => r.status !== 'rejected'))
    .sort((a, b) => b.reports.length - a.reports.length || computeTrust(a).score - computeTrust(b).score).slice(0, 5);
  return heading('Scam alerts', 'Recent reports from the community. Confirmed reports have been checked by moderators.') +
  `<div class="tabs" style="margin-bottom:14px">${[['all', 'All'], ...Object.entries(REPORT_CATEGORIES)].map(([k, l]) => `<button class="chip ${T.cat === k ? 'active' : ''}" onclick="T.cat='${k}';renderPage()">${l}</button>`).join('')}</div>
  <div class="layout"><div class="panel pad">${list.map(alertRow).join('') || '<p class="muted">No reports in this category.</p>'}</div>
  <aside class="stack right-rail"><div class="panel pad">${section('Most reported sellers')}${ranked.map(sellerRow).join('')}</div></aside></div>`;
}

function safetyPage() {
  const tip = (ic, title, items) => `<div class="panel pad">${section(`<span class="tsec">${I(ic)}${title}</span>`)}<ul class="tchecklist">${items.map(i => `<li>${I('check')}<span>${i}</span></li>`).join('')}</ul></div>`;
  return heading('How to shop safely online', 'The four scams TrustCheck sees most, and how to avoid each one.') +
  `<div class="cards">
    ${tip('users', 'Fake sellers', ['Check the seller on TrustCheck; take extra care with Facebook pages or Telegram channels that are <strong>only a few weeks old</strong>.', 'Make sure the page or website name is spelled exactly right. Scammers copy real shop names and logos.', 'Real shops give a physical address you can visit, for example a stall number in Olympic or Orussey market. Call or visit.', 'Reverse-image search product photos; photos copied from another shop are a giveaway.'])}
    ${tip('wallet', 'Payment scams', ['Pay through TrustCheck checkout, or pay by KHQR or cash <strong>when you receive the item</strong>.', 'Before any ABA, ACLEDA or Wing transfer, check that the account name your banking app shows matches the shop. <strong>Never</strong> send a deposit (ប្រាក់កក់) to a page you just found.', 'Don\'t move the chat to Telegram to "get a discount" (ទិញក្រៅ page).', 'Never share an OTP or PIN code (លេខកូដ), even with someone who says they are from your bank.'])}
    ${tip('box', 'Misleading products', ['Prices far below everyone else (like 70% off a new iPhone) mean fake, used or non-existent.', 'Ask for a live video, or a photo with today\'s date and your name written on paper.', 'Read the return policy <em>before</em> paying. "No refunds" is a warning sign.', 'For phones, check the IMEI and activation date before you pay; for branded goods, check the serial number.'])}
    ${tip('star', 'Fake reviews', ['Be wary of many short, generic 5-star reviews ("ល្អណាស់!!! ណែនាំ 100%") posted on the same day.', 'Trust detailed reviews that mention delivery, defects or customer service.', 'Read the 1- to 3-star reviews; they are usually the honest ones.', 'On TrustCheck, use the <strong>Authentic</strong> filter to see only reviews with proof of purchase.'])}
  </div>
  <div class="panel pad" style="margin-top:15px">${section('Been scammed? Do this now')}
    <ol class="tsteps"><li><strong>Call your bank's hotline immediately</strong> (ABA, ACLEDA, Wing…) and ask them to freeze the receiving account. Hours matter.</li>
    <li><strong>Report the account</strong> to the marketplace or social network.</li>
    <li><strong>Save evidence:</strong> screenshots, receipts, profile links and transaction IDs.</li>
    <li><strong>File a report with the police</strong> (bring your transfer receipts), and ${S.role === 'buyer' ? `<button class="link" onclick="goReport(null)">report it on TrustCheck</button>` : 'report it on TrustCheck'} to warn others.</li>
    <li><strong>Ignore "recovery" offers</strong> that ask for a fee. They are a second scam.</li></ol></div>`;
}

/* ================= SELLER: my trust & verification ================= */

function myTrustPage() {
  const t = mySeller(), c = computeTrust(t), v = t.verification;
  const pending = type => TDB.verifications.some(x => x.sellerId === t.id && x.type === type && x.status === 'pending');
  const step = (done, ic, title, desc, pts, action) => `<div class="side-item tstep ${done ? 'done' : ''}">
    <span class="cat-icon">${I(done ? 'check' : ic)}</span><div class="info"><strong>${title} <span class="muted">${pts}</span></strong><small>${desc}</small></div>
    ${done ? tag('DONE') : action}</div>`;
  const pend = type => pending(type) ? tag('AWAITING ADMIN', 'orange') : '';
  return heading('Trust & reviews', `How buyers see ${esc(t.name)} on TrustCheck, and how to raise your score.`, btn('View public profile', `openSeller('${t.id}')`, 'shield', 'primary')) +
  `<div class="statgrid">${stat('Trust score', `${c.score}/100`, 'shield', c.level.label)}${stat('Genuine rating', c.stats.avgGenuine ? c.stats.avgGenuine.toFixed(1) + '★' : '—', 'star', `${c.stats.total} reviews`)}${stat('Fake reviews', c.stats.suspicious, 'alert', 'Excluded from rating')}${stat('Scam reports', c.stats.verifiedReports + c.stats.pendingReports, 'flag', `${c.stats.pendingReports} under review`)}</div>
  <div class="layout"><div class="stack">
    <div class="panel pad">${section('Verification checklist', `<small class="muted">Each step raises your score</small>`)}
      ${step(v.business, 'doc', 'Business registration', 'Upload your Ministry of Commerce registration certificate (or patent tax certificate) for admin review.', '+15', pend('business') || btn('Upload', `verifyModal('business')`, 'doc', 'small primary'))}
      ${step(v.identity, 'id', 'Owner ID', "Upload the owner's Khmer national ID card or passport for admin review.", '+10', pend('identity') || btn('Upload', `verifyModal('identity')`, 'id', 'small primary'))}
      ${step(v.contact, 'phone', 'Contact details', 'Confirm your phone number with a one-time code.', '+5', btn('Verify', `phoneModal()`, 'phone', 'small primary'))}
      ${step(t.secureCheckout, 'lock', 'Secure checkout', 'Accept payment through TrustCheck checkout so buyers are protected.', '+5', btn('Turn on', `toggleCheckout()`, 'lock', 'small primary'))}
      ${step(t.returnPolicy, 'reply', 'Return policy', 'Publish a clear return and refund policy.', '+5', btn('Publish', `policyModal()`, 'doc', 'small primary'))}
    </div>
    ${feedbackPanel(t, c, 'owner')}
  </div>
  <aside class="stack right-rail">${factorsPanel(c)}
    <div class="panel pad"><div class="eyebrow" style="color:var(--accent)">Tip</div><h2 style="margin:9px 0">Reply to every complaint.</h2><p class="muted" style="font-size:12px;line-height:1.7">Buyers trust shops that answer criticism calmly and offer a fix. Your public replies show under each review and report.</p></div>
  </aside></div>`;
}

function verifyModal(type) { if (!hasPermission('shop:profile')) return;
  const label = type === 'business' ? 'business registration certificate' : "owner's national ID or passport";
  openModal(type === 'business' ? 'Verify your business' : 'Verify owner identity', `<form onsubmit="submitVerification(event,'${type}')">
    <p class="muted" style="margin-bottom:14px">Upload your ${label}. An admin reviews it, usually within one working day.</p>
    <label class="upload" for="vfFile">${I(type === 'business' ? 'doc' : 'id')}<div>Choose a file</div><small id="vfName">JPG, PNG or PDF. Demo only: the file is not uploaded.</small></label>
    <input type="file" id="vfFile" name="file" accept="image/*,.pdf" hidden required onchange="$('#vfName').textContent=this.files[0]?.name||''">
    <button class="btn primary" style="width:100%;margin-top:14px" type="submit">${I('send')} Submit for review</button></form>`);
}
function submitVerification(e, type) { if (!hasPermission('shop:profile')) return;
  e.preventDefault();
  const file = e.target.file.files[0];
  if (!file) { notify('Choose a file first'); return; }
  TDB.verifications.push({ id: uid(), sellerId: mySeller().id, type, date: today(), status: 'pending', note: 'Uploaded ' + file.name });
  saveTrust(); closeModal(); render(); notify('Submitted. An admin will review it.');
}
function phoneModal() { if (!hasPermission('shop:profile')) return;
  const t = mySeller();
  openModal('Verify your phone', `<form onsubmit="confirmPhone(event)"><p class="muted" style="margin-bottom:14px">We sent a 4-digit code to ${esc(t.phone)}. <strong>Demo code: 4821</strong></p>
    <div class="formrow"><label for="otp">Code</label><input class="field" id="otp" name="otp" inputmode="numeric" maxlength="4" required autocomplete="one-time-code"></div>
    <button class="btn primary" style="width:100%" type="submit">${I('check')} Verify</button></form>`);
}
function confirmPhone(e) { if (!hasPermission('shop:profile')) return;
  e.preventDefault();
  if (e.target.otp.value.trim() !== '4821') { notify('That code is not correct'); return; }
  mySeller().verification.contact = true; saveTrust(); closeModal(); render(); notify('Phone number verified');
}
function toggleCheckout() { if (!hasPermission('shop:profile')) return; mySeller().secureCheckout = true; saveTrust(); render(); notify('TrustCheck secure checkout turned on'); }
function policyModal() { if (!hasPermission('shop:profile')) return;
  openModal('Publish a return policy', `<form onsubmit="savePolicy(event)"><div class="formrow"><label for="pol">Your policy</label>
    <textarea class="field" id="pol" name="policy" rows="5" required minlength="20">Returns accepted within 7 days for unused items in original packaging. Faulty parts are replaced or refunded in full.</textarea></div>
    <button class="btn primary" style="width:100%" type="submit">${I('check')} Publish policy</button></form>`);
}
function savePolicy(e) { if (!hasPermission('shop:profile')) return; e.preventDefault(); const t = mySeller(); t.returnPolicy = true; t.policy = e.target.policy.value.trim(); saveTrust(); closeModal(); render(); notify('Return policy published'); }

function replyModal(sid, rid, kind) { if (!hasPermission('shop:profile')) return;
  openModal(kind === 'review' ? 'Reply to review' : 'Respond to report', `<form onsubmit="saveReply(event,'${sid}','${rid}','${kind}')">
    <div class="formrow"><label for="rp">Your public ${kind === 'review' ? 'reply' : 'response'}</label><textarea class="field" id="rp" name="text" rows="4" required minlength="10" maxlength="600" placeholder="Thank the customer, explain what happened and offer a fix."></textarea></div>
    <button class="btn primary" style="width:100%" type="submit">${I('send')} Post</button></form>`);
}
function saveReply(e, sid, rid, kind) { if (!hasPermission('shop:profile')) return;
  e.preventDefault();
  const t = findSeller(sid), list = kind === 'review' ? t.reviews : t.reports, item = list.find(x => x.id === rid);
  item[kind === 'review' ? 'reply' : 'response'] = { text: e.target.text.value.trim(), date: today() };
  saveTrust(); closeModal(); render(); notify('Posted publicly');
}

/* ================= ADMIN ================= */

function flaggedReviews() {
  return TDB.sellers.flatMap(t => analyzeReviews(t.reviews).filter(r => r.verdict === 'suspicious').map(r => ({ r, t })));
}
function modReview(sid, rid, action) { if (!canAdminEdit('admin:review-reviews')) return;
  const r = findSeller(sid)?.reviews.find(x => x.id === rid);
  if (!r || !['remove', 'approve', 'restore'].includes(action)) return;
  if (action === 'remove') r.removed = true;
  if (action === 'approve') r.approved = true;
  if (action === 'restore') { delete r.removed; delete r.approved; }
  saveTrust(); render(); notify(action === 'remove' ? 'Review removed from ratings' : action === 'approve' ? 'Review marked genuine' : 'Review restored');
}
function modReport(sid, rid, status) { if (!canAdminEdit('admin:review-scams')) return;
  const report = findSeller(sid)?.reports.find(x => x.id === rid);
  if (!report || !['pending', 'verified', 'rejected'].includes(status)) return;
  report.status = status;
  saveTrust(); render(); notify(status === 'verified' ? 'Scam report confirmed' : status === 'rejected' ? 'Report rejected' : 'Report reopened');
}
function modVerification(id, ok) { if (!canAdminEdit('admin:verify-businesses')) return;
  const v = TDB.verifications.find(x => x.id === id);
  const t = v && findSeller(v.sellerId);
  if (!t || v.status !== 'pending') return;
  v.status = ok ? 'approved' : 'rejected';
  if (ok) {
    t.verification[v.type] = true;
    const shop = shopOfSeller(t);
    if (shop && v.type === 'business') { shop.status = 'Verified'; save(); }
  }
  saveTrust(); render(); notify(ok ? `${t.name}: ${v.type === 'business' ? 'business' : 'identity'} verified` : 'Verification rejected');
}

function verificationQueue() {
  const l = TDB.verifications.filter(v => v.status === 'pending');
  if (!l.length) return '';
  return `<div class="panel" style="margin-bottom:18px"><div class="tabletitle"><h2>Verification requests</h2><p>${l.length} waiting for review</p></div><div class="tablewrap"><table><thead><tr><th>Seller</th><th>Document</th><th>Submitted</th><th>Action</th></tr></thead><tbody>
    ${l.map(v => { const t = findSeller(v.sellerId); return `<tr><td><strong>${esc(t?.name)}</strong></td><td>${v.type === 'business' ? 'Business registration' : 'Owner ID'}<br><small>${esc(v.note || '')}</small></td><td>${fmtDate(v.date)}</td><td><div class="tactions">${adminAction('admin:verify-businesses', btn('Approve', `modVerification('${v.id}',true)`, 'check', 'small primary') + btn('Reject', `modVerification('${v.id}',false)`, 'x', 'small danger'))}</div></td></tr>`; }).join('')}
  </tbody></table></div></div>`;
}

function adminScams() {
  const l = allReports().filter(r => (T.status === 'all' || r.status === T.status) && `${r.seller.name} ${r.description}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date));
  const chip = (k, l2) => `<button class="chip ${T.status === k ? 'active' : ''}" onclick="T.status='${k}';renderPage()">${l2} (${k === 'all' ? allReports().length : allReports().filter(r => r.status === k).length})</button>`;
  return heading('Scam reports', 'Confirm or reject community reports. Confirmed reports lower a seller\'s trust score by 12 points; reports under review by 4.') +
  `<div class="tabs" style="margin-bottom:14px">${chip('pending', 'Under review')}${chip('verified', 'Confirmed')}${chip('rejected', 'Rejected')}${chip('all', 'All')}</div>
  <div class="panel"><div class="tablewrap"><table><thead><tr><th>Seller</th><th>Report</th><th>Lost</th><th>Date</th><th>Status</th><th>Action</th></tr></thead><tbody>
  ${l.map(r => `<tr><td><button class="link" onclick="openSeller('${r.seller.id}')"><strong>${esc(r.seller.name)}</strong></button><br><small>Trust ${computeTrust(r.seller).score}</small></td>
    <td>${tag(REPORT_CATEGORIES[r.category] || r.category, 'blue')}<div class="tdesc">${esc(r.description)}</div><small>Paid by ${esc(r.payment)} · ${esc(r.reporter)}${r.evidence?.length ? ` · ${r.evidence.length} file(s)` : ''}</small></td>
    <td>${r.amount ? money(r.amount) : '—'}</td><td class="nowrap">${fmtDate(r.date)}</td>
    <td>${r.status === 'verified' ? tag('Confirmed', 'red') : r.status === 'rejected' ? tag('Rejected') : tag('Pending', 'orange')}</td>
    <td><div class="tactions">${adminAction('admin:review-scams', r.status === 'pending' ? btn('Confirm', `modReport('${r.seller.id}','${r.id}','verified')`, 'check', 'small danger') + btn('Reject', `modReport('${r.seller.id}','${r.id}','rejected')`, 'x', 'small') : btn('Reopen', `modReport('${r.seller.id}','${r.id}','pending')`, 'reply', 'small'))}</div></td></tr>`).join('') || `<tr><td colspan="6" class="muted">No reports here.</td></tr>`}
  </tbody></table></div></div>`;
}

function adminReviews() {
  const l = flaggedReviews().filter(({ r, t }) => `${t.name} ${r.text}`.toLowerCase().includes(query.toLowerCase()));
  const done = TDB.sellers.flatMap(t => t.reviews.filter(r => r.removed || r.approved).map(r => ({ r, t })));
  return heading('Fake reviews', 'Reviews our checks flagged as likely fake. Remove them from ratings, or mark them genuine.') +
  `<div class="layout"><div class="stack">${l.length ? l.map(({ r, t }) => `<div class="panel pad"><div class="trow" style="margin-bottom:6px"><button class="link" onclick="openSeller('${t.id}')"><strong>${esc(t.name)}</strong></button><small class="muted">Trust ${computeTrust(t).score}</small></div>${reviewItem(r, t, 'admin')}</div>`).join('')
    : empty('No flagged reviews', 'New reviews are checked automatically as they are posted.')}</div>
  <aside class="stack right-rail"><div class="panel pad">${section('Recently moderated')}${done.map(({ r, t }) => `<div class="side-item"><div class="info"><strong>${esc(r.author)} on ${esc(t.name)}</strong><small>${r.removed ? 'Removed' : 'Marked genuine'}</small></div>${canAdminEdit('admin:review-reviews') ? `<button class="link" onclick="modReview('${t.id}','${r.id}','restore')">Undo</button>` : ''}</div>`).join('') || '<p class="muted">Nothing yet.</p>'}</div>
  <div class="panel pad"><div class="eyebrow" style="color:var(--accent)">How reviews are flagged</div><p class="muted" style="font-size:12px;line-height:1.7;margin-top:8px">Two or more signals mark a review as likely fake: very short 5-star text, generic phrases, near-duplicates, brand-new accounts, same-day bursts of 5-star reviews, or excessive caps and exclamation marks.</p></div></aside></div>`;
}

function adminTrust() {
  const l = TDB.sellers.filter(t => !query || sellerMatches(t, query.toLowerCase())).map(t => ({ t, c: computeTrust(t) })).sort((a, b) => a.c.score - b.c.score);
  return heading('Seller trust', 'Every seller TrustCheck knows about, riskiest first. Marketplace shops and off-platform sellers reported by shoppers.') +
  `<div class="panel"><div class="tablewrap"><table><thead><tr><th>Seller</th><th>Type</th><th>Score</th><th>Reviews</th><th>Reports</th><th>Losses</th><th></th></tr></thead><tbody>
  ${l.map(({ t, c }) => `<tr><td><strong>${esc(t.name)}</strong><br><small>${esc(t.category || '—')}</small></td><td>${t.rokShop ? tag('Marketplace', 'blue') : tag('Online', 'orange')}</td>
    <td><span class="tscore ${c.level.key}">${I('shield')}${c.score}</span> <small>${c.level.label}</small></td>
    <td>${c.stats.total}${c.stats.suspicious ? ` <small class="tbad">(${c.stats.suspicious} fake)</small>` : ''}</td>
    <td>${c.stats.verifiedReports} confirmed<br><small>${c.stats.pendingReports} pending</small></td><td>${c.stats.moneyLost ? money(c.stats.moneyLost) : '—'}</td>
    <td>${btn('View', `openSeller('${t.id}')`, 'chevron', 'small')}</td></tr>`).join('')}
  </tbody></table></div></div>`;
}

/* ================= register pages & start ================= */

const TRUST_PAGES = {
  trust: trustHome, 'trust-profile': trustProfile, checker: checkerPage, 'report-scam': reportPage,
  alerts: alertsPage, safety: safetyPage, 'my-trust': myTrustPage,
  'admin-scams': adminScams, 'admin-reviews': adminReviews, 'admin-trust': adminTrust,
};

/* ================= floating messages button ================= */
let fabOpen = false;
function renderFab() {
  const el = document.getElementById('msgFab'); if (!el) return;
  if (!hasPermission('messages:use') || S.page === 'chat' || S.page === 'discover') { el.innerHTML = ''; fabOpen = false; return; }
  const u = unreadTotal();
  const ids = Object.keys(S.messages).map(Number).filter(id => shopById(id))
    .sort((a, b) => ((S.unread[b] || 0) > 0) - ((S.unread[a] || 0) > 0) || lastTs(b) - lastTs(a)).slice(0, 5);
  const list = ids.map(id => {
    const s = shopById(id), last = (S.messages[id] || []).at(-1), n = S.unread[id] || 0;
    return `<button class="fabchat ${n ? 'unread' : ''}" onclick="fabGo(${id})">${avatar(s.initial, s.color, true)}${ONLINE.includes(id) ? '<i class="online"></i>' : ''}
      <span class="fabtxt"><strong>${esc(s.name)}</strong><small>${preview(last)}</small></span>${n ? `<b class="fabn">${n}</b>` : ''}</button>`;
  }).join('') || '<p class="fabempty">No conversations yet.</p>';
  el.innerHTML = `${fabOpen ? `<div class="fabpanel" role="dialog" aria-label="Recent messages">
      <div class="fabhead"><strong>${I('message')} Messages</strong>${u ? `<span class="fabn">${u} new</span>` : ''}<button class="iconbtn" aria-label="Close" onclick="toggleFab()">${I('x')}</button></div>
      <div class="fablist">${list}</div>
      <button class="fabfoot" onclick="fabGo()">Open all messages</button></div>` : ''}
    <button class="fabbtn ${fabOpen ? 'open' : ''}" onclick="toggleFab()" aria-expanded="${fabOpen}" aria-label="Messages${u ? `, ${u} unread` : ''}" title="Messages">${I(fabOpen ? 'x' : 'message')}${u && !fabOpen ? `<span class="fabbadge">${u > 99 ? '99+' : u}</span>` : ''}</button>`;
}
function toggleFab() { fabOpen = !fabOpen; renderFab(); if (fabOpen) document.querySelector('.fabchat')?.focus(); }
function fabGo(id) { fabOpen = false; if (id) openChat(id); else { chatView = 'list'; go('chat'); } }
const _rokUpdateBadge = updateBadge;
updateBadge = function () { _rokUpdateBadge(); renderFab(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && fabOpen) { fabOpen = false; renderFab(); } });
document.addEventListener('pointerdown', e => { if (fabOpen && !e.target.closest('#msgFab')) { fabOpen = false; renderFab(); } });

S.shops.forEach(s => { const t = sellerOfShop(s.id); if (t) t.verification.business = s.status === 'Verified'; });
render();

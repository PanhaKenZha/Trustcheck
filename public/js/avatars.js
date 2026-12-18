/* Illustrated profile pictures, drawn as inline SVG (no photos, nothing loaded from outside).
   personPic() draws a person; shopPic() draws a shop logo. Both are deterministic: the same name
   always gives the same picture. picFor(initials) supplies pictures for the marketplace (rok.js). */

const AV = {
  skin: ['#c68a5e', '#b67a50', '#d39b6c', '#a86d45', '#dca77a', '#bf8457'],
  hair: ['#1d1714', '#231a15', '#2e211a', '#3b2a20'],
  shirt: ['#48e0b2', '#65b7ff', '#ff9f6e', '#c49bff', '#ffd166', '#f07892', '#5fd3e6', '#9be08a'],
  bg: ['#224439', '#253c50', '#493c29', '#3b2d4d', '#452b36', '#24414a'],
};

function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (arr, h, salt = 0) => arr[(h >>> salt) % arr.length];

const HAIR = {
  m: [
    { front: 'M20.5 28c-1-10 5-16 11.5-16s13 5 11.5 16c-1.5-4-3-6-5-7-4 2-10 2-14 0-2 1-3.5 3-4 7z' },
    { front: 'M20.5 29c-1.5-11 5-17.5 12-17.5 8 0 13 6 11 17-1-4-2.5-6.5-4-7.5-6 0-12-1.5-15-4-2 2-3.5 6-4 12z' },
    { front: 'M21 26c1-8 6-12 11-12s10 4 11 12c-3-3-7-4.5-11-4.5S24 23 21 26z' },
  ],
  f: [
    { back: 'M18 30c-1-12 6-19 14-19s15 7 14 19l1 24H17z', front: 'M20.5 28c0-9 5-15 11.5-15s11.5 6 11.5 15c-4-1-8-4-10-8-2 4-7 7-13 8z' },
    { bun: true, front: 'M20.5 29c-1-10 5-16 11.5-16s12.5 6 11.5 16c-2-5-6-8-11.5-8S22.5 24 20.5 29z' },
    { back: 'M18.5 31c-1-12 5.5-19 13.5-19s14.5 7 13.5 19c0 5-1 9-3 11H21.5c-2-2-3-6-3-11z', front: 'M21 27c1-8 5-13 11-13s10 5 11 13c-6 0-14-2-17-7-1 3-3 6-5 7z' },
  ],
};

// opts: { g: 'f' | 'm', glasses: bool }
function personPic(name, opts = {}) {
  const h = hashStr(name);
  const g = opts.g || (h % 2 ? 'f' : 'm');
  const skin = pick(AV.skin, h, 3), hair = pick(AV.hair, h, 5), shirt = pick(AV.shirt, h, 7), bg = pick(AV.bg, h, 11);
  const style = pick(HAIR[g], h, 13);
  const glasses = opts.glasses ?? ((h >>> 17) % 5 === 0);
  return `<svg class="pic" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" fill="${bg}"/>
    ${style.back ? `<path d="${style.back}" fill="${hair}"/>` : ''}
    <path d="M9 66c1.5-13 10.5-19.5 23-19.5S53.5 53 55 66z" fill="${shirt}"/>
    <path d="M26 48.5l6 5 6-5" stroke="rgba(0,0,0,.25)" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M27 40h10v8.5c-3 2-7 2-10 0z" fill="${skin}"/><path d="M27 43c3 1.6 7 1.6 10 0v-3H27z" fill="rgba(0,0,0,.12)"/>
    <ellipse cx="20.7" cy="30" rx="2" ry="3" fill="${skin}"/><ellipse cx="43.3" cy="30" rx="2" ry="3" fill="${skin}"/>
    <ellipse cx="32" cy="29" rx="11.5" ry="13" fill="${skin}"/>
    ${style.bun ? `<circle cx="32" cy="11.5" r="6" fill="${hair}"/>` : ''}
    <path d="${style.front}" fill="${hair}"/>
    <path d="M25.5 26.4q2-1.2 4 0M34.5 26.4q2-1.2 4 0" stroke="${hair}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <circle cx="27.5" cy="30.2" r="1.45" fill="#24170f"/><circle cx="36.5" cy="30.2" r="1.45" fill="#24170f"/>
    <circle cx="25" cy="34.5" r="2" fill="#e0715a" opacity=".22"/><circle cx="39" cy="34.5" r="2" fill="#e0715a" opacity=".22"/>
    <path d="M28.6 36.3q3.4 2.6 6.8 0" stroke="#6e3527" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    ${glasses ? '<g stroke="#15110f" stroke-width="1.1" fill="none"><circle cx="27.5" cy="30.2" r="3.5"/><circle cx="36.5" cy="30.2" r="3.5"/><path d="M31 30.2h2"/></g>' : ''}
  </svg>`;
}

const SHOP_COLORS = [['#245748', '#99f7d6'], ['#253c50', '#a8d7ff'], ['#493c29', '#ffd59b'], ['#3b2d4d', '#d9c2ff'], ['#452b36', '#ffb0ba'], ['#24414a', '#9eeaf5']];
const CATEGORY_ICON = { 'motor': 'bike', 'phone': 'phone', 'electronic': 'headphone', 'laptop': 'laptop', 'computer': 'laptop', 'fashion': 'shirt', 'shoe': 'shoe', 'food': 'store', 'grocer': 'store', 'home': 'home', 'repair': 'settings' };
function iconForCategory(cat) {
  const c = String(cat || '').toLowerCase();
  for (const [k, v] of Object.entries(CATEGORY_ICON)) if (c.includes(k)) return v;
  return 'store';
}
function shopPic(name, icon) {
  const [bg, fg] = pick(SHOP_COLORS, hashStr(name), 3);
  const path = (typeof icons !== 'undefined' && icons[icon]) || '';
  return `<svg class="pic" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/>
    <circle cx="32" cy="32" r="21" fill="${fg}" opacity=".14"/>
    <g transform="translate(17.6 17.6) scale(1.2)" fill="none" stroke="${fg}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</g></svg>`;
}

// Pictures for the marketplace (rok.js), keyed by the initials it uses.
const PIC_SPECS = {
  SL: ['person', 'Sokha Lim', { g: 'f' }],
  DC: ['person', 'Dara Chan', { g: 'm' }],
  ME: ['person', 'My account', { g: 'm', glasses: false }],
  SK: ['person', 'Sreyneang Kim', { g: 'f' }],
  VH: ['person', 'Vibol Heng', { g: 'm', glasses: true }],
  CP: ['person', 'Chanthou Pich', { g: 'f' }],
  MP: ['shop', 'MotoParts KH', 'bike'],
  TC: ['shop', 'Tech Corner', 'laptop'],
  US: ['shop', 'Urban Sole', 'shoe'],
  CM: ['shop', 'City Moto Supply', 'settings'],
  AD: ['shop', 'TrustCheck Admin', 'shield'],
};
const PIC_CACHE = {};
function picFor(initial) {
  if (PIC_CACHE[initial]) return PIC_CACHE[initial];
  const s = PIC_SPECS[initial];
  if (!s) return '';
  return (PIC_CACHE[initial] = s[0] === 'person' ? personPic(s[1], s[2]) : shopPic(s[1], s[2]));
}

// Prices: Cambodia uses US dollars and riel side by side. Approximate rate for display only.
const KHR_PER_USD = 4100;
const riel = usd => '≈ ' + (Math.round(usd * KHR_PER_USD / 100) * 100).toLocaleString('en-US') + '៛';

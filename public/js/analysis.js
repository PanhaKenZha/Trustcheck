// TrustCheck analysis engine: trust scores, fake-review detection, link and message checks.
// Everything here is heuristic and explainable: each signal produces a human-readable reason.

const REPORT_CATEGORIES = {
  fake_seller: 'Fake seller',
  payment_scam: 'Payment scam',
  misleading_product: 'Misleading product',
  fake_reviews: 'Fake reviews',
  non_delivery: 'Item never delivered',
};

/* ---------------- text helpers ---------------- */

const KHMER = /[\u1780-\u17FF]/;
function normalizeText(t) {
  return String(t || '').toLowerCase().replace(/[^a-z0-9 \u1780-\u17FF]/g, ' ').replace(/[\u17D4-\u17DA]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Khmer is written without spaces between words, so compare Khmer text by character pairs instead of words.
function textTokens(t) {
  const norm = normalizeText(t);
  if (!KHMER.test(norm)) return new Set(norm.split(' ').filter(Boolean));
  const flat = norm.replace(/ /g, '');
  const set = new Set();
  for (let i = 0; i < flat.length - 1; i++) set.add(flat.slice(i, i + 2));
  return set;
}

// Jaccard similarity of word sets, 0..1
function textSimilarity(a, b) {
  const A = textTokens(a);
  const B = textTokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach(w => { if (B.has(w)) inter++; });
  return inter / (A.size + B.size - inter);
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[m][n];
}

/* ---------------- fake review detection ---------------- */

const GENERIC_PHRASES = [
  'best product ever', 'highly recommend', 'amazing seller', 'best seller ever', 'best seller',
  '100 original', 'must buy', 'super fast', 'love it', 'five stars', 'very good product', 'great seller',
  // Khmer: "very good", "recommend 100", "amazing", "very good seller", "very fast", "very good goods"
  'ល្អណាស់', 'ណែនាំ 100', 'អស្ចារ្យ', 'អ្នកលក់ល្អ', 'លឿនណាស់', 'ទំនិញល្អណាស់',
];

function reviewFlags(review, allReviews) {
  const flags = [];
  const text = review.text || '';
  const norm = normalizeText(text);
  const genericHits = GENERIC_PHRASES.filter(p => norm.includes(p));

  if (review.rating >= 5 && text.trim().length < 40) flags.push('Very short 5-star review with no details');
  if (genericHits.length) flags.push('Generic, copy-paste style phrasing');
  if (allReviews.some(o => o.id !== review.id && textSimilarity(o.text, text) >= 0.5)) flags.push('Nearly identical to another review');
  if ((review.accountAgeDays ?? 999) < 14) flags.push('Posted from a brand-new account');
  const sameDayFiveStars = allReviews.filter(o => o.rating === 5 && o.date === review.date).length;
  if (review.rating === 5 && sameDayFiveStars >= 3) flags.push(`One of ${sameDayFiveStars} five-star reviews posted on the same day`);
  const letters = text.replace(/[^A-Za-z]/g, '');
  const caps = letters.replace(/[^A-Z]/g, '').length;
  if ((text.match(/!/g) || []).length >= 3 || (letters.length > 12 && caps / letters.length > 0.6)) {
    flags.push('Excessive capital letters or exclamation marks');
  }
  return flags;
}

// verdict: 'authentic' | 'unverified' | 'suspicious'
// Reviews removed by a moderator are excluded; ones a moderator approved count as authentic.
function analyzeReviews(reviews) {
  const live = (reviews || []).filter(r => !r.removed);
  return live.map(r => {
    if (r.approved) return { ...r, flags: [], verdict: 'authentic' };
    const flags = reviewFlags(r, live);
    let verdict;
    if (flags.length >= 2) verdict = 'suspicious';
    else if (r.verifiedPurchase && flags.length === 0) verdict = 'authentic';
    else verdict = 'unverified';
    return { ...r, flags, verdict };
  });
}

/* ---------------- seller trust score ---------------- */

function levelOf(score) {
  if (score >= 75) return { key: 'good', label: 'Trusted', summary: 'Strong verification and genuine customer feedback. Still use protected payment methods.' };
  if (score >= 50) return { key: 'warn', label: 'Use caution', summary: 'Some trust signals are missing or there are complaints. Use buyer protection and avoid paying upfront.' };
  return { key: 'bad', label: 'High risk', summary: 'Serious warning signs or confirmed scam reports. We recommend you do not buy from this seller.' };
}

const avg = arr => arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;

function computeTrust(seller) {
  const reviews = analyzeReviews(seller.reviews || []);
  const genuine = reviews.filter(r => r.verdict !== 'suspicious');
  const suspicious = reviews.filter(r => r.verdict === 'suspicious');
  const verifiedReports = (seller.reports || []).filter(r => r.status === 'verified');
  const pendingReports = (seller.reports || []).filter(r => r.status === 'pending');
  const v = seller.verification || {};

  const factors = [];
  let score = 40;
  const add = (label, pts, detail) => { pts = Math.round(pts); score += pts; factors.push({ label, pts, detail }); };

  add('Business registration', v.business ? 15 : 0, v.business ? 'Registration documents checked' : 'No business registration on file');
  add('Owner identity', v.identity ? 10 : 0, v.identity ? 'Owner ID verified' : 'Owner identity not verified');
  add('Contact details', v.contact ? 5 : -5, v.contact ? 'Phone and email confirmed' : 'No confirmed way to contact the seller');

  const years = Number(seller.yearsActive || 0);
  if (years < 0.5) add('Seller history', -8, 'Started selling less than 6 months ago');
  else add('Seller history', Math.min(years * 2.5, 10), `On record for ${years >= 1 ? Math.floor(years) + '+ years' : 'under a year'}`);

  add('Checkout security', seller.secureCheckout ? 5 : -5, seller.secureCheckout ? 'Secure checkout with buyer protection' : 'No secure checkout; payment by direct transfer or chat');
  add('Return policy', seller.returnPolicy ? 5 : 0, seller.returnPolicy ? 'Published return / refund policy' : 'No published return policy');

  if (genuine.length) {
    const g = avg(genuine.map(r => r.rating));
    const confidence = Math.min(1, genuine.length / 5);
    add('Genuine reviews', (g - 3) * 7.5 * confidence, `${g.toFixed(1)}★ average across ${genuine.length} genuine review${genuine.length > 1 ? 's' : ''}`);
  } else {
    add('Genuine reviews', 0, 'No genuine reviews yet');
  }

  if (reviews.length) {
    const ratio = suspicious.length / reviews.length;
    add('Suspicious reviews', -ratio * 25, suspicious.length ? `${suspicious.length} of ${reviews.length} reviews look fake` : 'No fake-looking reviews detected');
  }

  const reportPenalty = Math.min(45, verifiedReports.length * 12 + pendingReports.length * 4);
  add('Scam reports', -reportPenalty,
    (verifiedReports.length || pendingReports.length)
      ? `${verifiedReports.length} confirmed, ${pendingReports.length} under review`
      : 'No scam reports');

  score = Math.max(0, Math.min(100, score));
  const capped = verifiedReports.length >= 3 && score > 25;
  if (capped) score = 25;

  return {
    score,
    level: levelOf(score),
    factors,
    capped,
    reviews,
    stats: {
      total: reviews.length,
      authentic: reviews.filter(r => r.verdict === 'authentic').length,
      unverified: reviews.filter(r => r.verdict === 'unverified').length,
      suspicious: suspicious.length,
      avgAll: avg(reviews.map(r => r.rating)),
      avgGenuine: avg(genuine.map(r => r.rating)),
      verifiedReports: verifiedReports.length,
      pendingReports: pendingReports.length,
      moneyLost: (seller.reports || []).filter(r => r.status !== 'rejected').reduce((s, r) => s + (Number(r.amount) || 0), 0),
    },
  };
}

/* ---------------- link checker ---------------- */

const SUSPICIOUS_TLDS = ['xyz', 'top', 'click', 'loan', 'zip', 'icu', 'buzz', 'cyou', 'rest', 'monster', 'cam', 'sbs', 'cfd', 'live'];
const KNOWN_BRANDS = {
  amazon: ['amazon.com'], ebay: ['ebay.com'], paypal: ['paypal.com'], aliexpress: ['aliexpress.com'],
  alibaba: ['alibaba.com'], shopee: ['shopee.com', 'shopee.sg', 'shopee.co.th', 'shopee.ph'],
  lazada: ['lazada.com', 'lazada.sg', 'lazada.co.th'], walmart: ['walmart.com'], apple: ['apple.com'],
  facebook: ['facebook.com'], instagram: ['instagram.com'], tiktok: ['tiktok.com'],
};
const URL_KEYWORDS = ['free', 'giveaway', 'clearance', 'winner', 'prize', 'verify', 'login', 'account-update', 'secure-pay', 'cheap', '90off', 'flash-sale', 'outlet', 'promo'];

function registrableDomain(host) {
  const parts = host.split('.');
  // naive: handle common 2-level suffixes like co.th, com.kh
  if (parts.length >= 3 && ['co', 'com', 'org', 'net', 'gov', 'edu'].includes(parts[parts.length - 2])) return parts.slice(-3).join('.');
  return parts.slice(-2).join('.');
}

function checkUrl(input, sellers) {
  const raw = String(input || '').trim();
  if (!raw) return { error: 'Paste a website link to check.' };
  const hadScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
  let url;
  try { url = new URL(hadScheme ? raw : 'https://' + raw); } catch { return { error: "That doesn't look like a valid web address." }; }
  if (!/^https?:$/.test(url.protocol)) return { error: 'Only http and https links can be checked.' };

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const flags = [];
  const good = [];
  const add = (weight, msg) => flags.push({ weight, msg });

  if (hadScheme && url.protocol === 'http:') add(20, 'The link is not secure (no HTTPS). Never enter card or login details on it.');
  else if (hadScheme) good.push('Uses a secure HTTPS connection (note: scam sites can have HTTPS too).');

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(35, 'Uses a raw IP address instead of a domain name, which real shops almost never do.');
  if (host.split('.').some(p => p.startsWith('xn--'))) add(30, 'Contains look-alike international characters (punycode) that can imitate a real brand.');

  const tld = host.split('.').pop();
  if (SUSPICIOUS_TLDS.includes(tld)) add(15, `The ".${tld}" domain ending is cheap and frequently used by short-lived scam shops.`);

  const reg = registrableDomain(host);
  const core = reg.split('.')[0];
  if (!core.startsWith('xn--') && (core.match(/-/g) || []).length >= 2) add(10, 'The domain has several hyphens, common in fake "outlet" or "sale" sites.');
  if ((core.match(/\d/g) || []).length >= 4) add(8, 'The domain contains many numbers.');
  if (host.split('.').length > 4) add(10, 'The address has an unusually long chain of sub-domains.');

  // Brand impersonation: check every word of the address, undoing common character swaps (0→o, 1→l …)
  const deLeet = w => w.replace(/0/g, 'o').replace(/[1!|]/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/@/g, 'a');
  const tokens = host.split(/[.-]/).filter(Boolean);
  for (const [brand, official] of Object.entries(KNOWN_BRANDS)) {
    if (official.some(d => host === d || host.endsWith('.' + d))) { good.push(`This is an official ${brand} domain.`); break; }
    const exact = tokens.find(tk => tk === brand);
    const lookalike = tokens.find(tk => tk !== brand && tk.length >= 4 &&
      (deLeet(tk) === brand || (brand.length >= 5 && levenshtein(deLeet(tk), brand) <= 1)));
    if (lookalike) { add(45, `"${lookalike}" looks like a misspelling of "${brand}", a common trick to imitate a real brand.`); break; }
    if (exact || host.includes(brand)) { add(35, `Uses the name "${brand}" but is not the official ${brand} website.`); break; }
  }

  const full = (host + url.pathname + url.search).toLowerCase();
  const kw = URL_KEYWORDS.filter(k => full.includes(k));
  if (kw.length) add(Math.min(20, kw.length * 7), `Contains bait words often used in scams: ${kw.map(k => `"${k}"`).join(', ')}.`);

  const match = (sellers || []).find(s => s.website && registrableDomain(normHost(s.website)) === reg);
  let seller = null;
  if (match) {
    const t = computeTrust(match);
    seller = { id: match.id, name: match.name, score: t.score, level: t.level };
    if (t.level.key === 'bad') add(40, `This site belongs to "${match.name}", which TrustCheck rates High risk.`);
    else if (t.level.key === 'good') good.push(`This site belongs to "${match.name}", a Trusted seller on TrustCheck.`);
  }

  const risk = Math.min(100, flags.reduce((s, f) => s + f.weight, 0));
  return { host, risk, level: riskLevel(risk), flags, good, seller };
}

function normHost(s) {
  return String(s || '').toLowerCase().trim().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
}

function riskLevel(risk) {
  if (risk >= 45) return { key: 'bad', label: 'High risk' };
  if (risk >= 15) return { key: 'warn', label: 'Suspicious' };
  return { key: 'good', label: 'No obvious red flags' };
}

/* ---------------- message / offer checker ---------------- */

const MESSAGE_RULES = [
  { re: /(screenshot|slip|វិក្កយបត្រ|រូបថតវិក្កយបត្រ).{0,40}(ផ្ទេរ|paid|បង់|KHQR|ABA)|(ផ្ទេរ|បង់|paid).{0,40}(screenshot|slip|រួចហើយ)/i, weight: 25, msg: 'Points to a payment screenshot instead of real money. Fake KHQR and transfer slips are common; check your own banking app before you hand over anything.' },
  { re: /លេខកូដ\s?(OTP|សម្ងាត់)|លេខ PIN|ផ្ញើលេខកូដ/i, weight: 45, group: 'otp', msg: 'Asks you to send a code (OTP / លេខកូដ). Nobody genuine ever needs it, not a buyer, a seller or your bank.' },
  { re: /កក់ប្រាក់|ប្រាក់កក់|កក់លុយ|បង់មុន|ផ្ទេរមុន|ផ្ទេរប្រាក់មុន/, weight: 20, group: 'deposit', msg: 'Asks for a deposit or payment before you receive anything (កក់ប្រាក់ / បង់មុន).' },
  { re: /ក្រៅ\s?(page|ផេក|កម្មវិធី|app)|ទិញក្រៅ/i, weight: 25, group: 'off', msg: 'Wants to finish the deal outside the page or app, where you have no protection.' },
  { re: /ថ្ងៃនេះតែប៉ុណ្ណោះ|នៅសល់តែ|ប្រញាប់|ឱកាសចុងក្រោយ/, weight: 15, group: 'urgency', msg: 'Uses urgency ("today only", "only a few left") to rush you.' },
  { re: /បញ្ចុះតម្លៃ\s?[7-9]\d\s?%/, weight: 20, group: 'discount', msg: 'The discount (បញ្ចុះតម្លៃ) is unrealistically large; prices far below market are a classic bait.' },
  { re: /មិន(អាច)?(ប្តូរ|សងប្រាក់វិញ|សងលុយវិញ)/, weight: 10, group: 'refund', msg: 'States no exchanges or refunds.' },
  { re: /ឈ្នះរង្វាន់|អបអរសាទរ.{0,30}រង្វាន់/, weight: 30, group: 'prize', msg: 'Claims you have won a prize (ឈ្នះរង្វាន់), a common phishing hook.' },
  { re: /ថ្លៃគយ|ថ្លៃដោះលែង|ថ្លៃពន្ធ/, weight: 25, group: 'customs', msg: 'Asks for a surprise customs or release fee, a common follow-up scam.' },
  { re: /gift ?cards?|itunes card|steam card|google play card/i, weight: 40, msg: 'Asks for payment in gift cards. Legitimate sellers never do this, and it cannot be refunded.' },
  { re: /\b(bitcoin|btc|usdt|crypto|ethereum|eth|binance)\b/i, weight: 35, msg: 'Asks for cryptocurrency, which is irreversible and untraceable.' },
  { re: /western union|moneygram|wire transfer|bank transfer only|transfer to (my|this) account/i, weight: 25, msg: 'Insists on a direct bank or wire transfer, so you lose buyer protection.' },
  { re: /friends (and|&) family|f&f/i, weight: 30, msg: 'Asks for a "friends & family" payment, which skips purchase protection.' },
  { re: /(outside|off) (the )?(platform|app|marketplace|site)|whats ?app|telegram|wechat|line me|dm me to pay/i, weight: 25, group: 'off', msg: 'Wants to move the deal off the platform to a chat app, where you have no protection.' },
  { re: /\b(today only|act now|hurry|last chance|only \d+ left|expires in|limited time|urgent)\b/i, weight: 15, group: 'urgency', msg: 'Uses urgency or pressure tactics to stop you thinking it through.' },
  { re: /\b([7-9]\d)\s?% ?off\b|too good|unbelievable price|almost free/i, weight: 20, group: 'discount', msg: 'The discount is unrealistically large; prices far below market are a classic bait.' },
  { re: /\b(deposit|advance payment|pay first|pay upfront|reservation fee|booking fee)\b/i, weight: 20, group: 'deposit', msg: 'Asks for a deposit or upfront payment before you receive anything.' },
  { re: /(customs|clearance|shipping|release) fee|tax to release/i, weight: 25, group: 'customs', msg: 'Asks for a surprise customs or "release" fee, a common follow-up scam.' },
  { re: /\b(otp|verification code|one[- ]time (pass)?code|pin code|cvv)\b/i, weight: 45, group: 'otp', msg: 'Asks for a code, PIN or CVV. Never share these with anyone.' },
  { re: /no (returns?|refunds?)|all sales final|non-?refundable/i, weight: 10, group: 'refund', msg: 'States no returns or refunds.' },
  { re: /you (have )?won|congratulations.*(prize|winner)|claim your (prize|reward)/i, weight: 30, group: 'prize', msg: 'Claims you have won a prize, a common phishing hook.' },
  { re: /click (this|the) link|bit\.ly|tinyurl|t\.co\//i, weight: 10, msg: 'Pushes you to click a (possibly shortened) link. Check it with the link checker first.' },
];

function checkMessage(text) {
  const t = String(text || '');
  if (t.trim().length < 10) return { error: 'Paste the seller\'s message or offer text (at least a sentence).' };
  const seen = new Set();
  const flags = MESSAGE_RULES.filter(r => r.re.test(t))
    .filter(r => !r.group || (!seen.has(r.group) && seen.add(r.group)))
    .map(r => ({ weight: r.weight, msg: r.msg }));
  const risk = Math.min(100, flags.reduce((s, f) => s + f.weight, 0));
  return { risk, level: riskLevel(risk), flags };
}

/* Product listings: shops post products for sale, buyers browse them.
   Seller workspace: "My products" (add, edit, mark sold out, delete).
   Buyer workspace: "Shop products" (browse, filter, see each shop's trust score, message the shop).
   Loaded after rok.js and before trust.js; trust helpers (shopTrustBadge, openShopTrust) are used at render time. */

const PRODUCT_SEED = [
  { id: 101, shop: 1, name: 'ខ្សែក្រវ៉ាត់ម៉ូតូ Honda Click 125i (K35 ដើម)', desc: 'Original K35 drive belt for Honda Click 125i. មានស្តុក។ Fitting available at the shop near Olympic market.', category: 'Motor parts', price: 18, stock: 12, condition: 'New', art: 'belt', tone: 'green', photo: '', status: 'Active', created: '2026-11-20' },
  { id: 102, shop: 1, name: 'Brake pads for Honda Scoopy', desc: 'Front brake pads, original part. ធានា ៣ ខែ (3-month warranty).', category: 'Motor parts', price: 9, stock: 30, condition: 'New', art: 'bike', tone: 'orange', photo: '', status: 'Active', created: '2026-11-28' },
  { id: 103, shop: 2, name: 'Wireless earbuds, Bluetooth 5.3', desc: 'Up to 24 h with the charging case. 3-month shop warranty. Delivery in Phnom Penh 6,000៛.', category: 'Electronics', price: 36, stock: 8, condition: 'New', art: 'headphone', tone: 'purple', photo: '', status: 'Active', created: '2026-12-02' },
  { id: 104, shop: 2, name: 'USB-C docking station, 7-in-1', desc: '2 × HDMI, 3 × USB-A, SD card reader, 100 W charging. ធានាពីហាង ៦ ខែ (6-month warranty).', category: 'Computers', price: 39, stock: 5, condition: 'New', art: 'laptop', tone: 'green', photo: '', status: 'Active', created: '2026-12-05' },
  { id: 105, shop: 3, name: 'Running shoes, sizes 40–44', desc: 'Black and grey. Try them on at our Toul Kork store before you pay.', category: 'Fashion', price: 72, stock: 6, condition: 'New', art: 'shoe', tone: 'orange', photo: '', status: 'Active', created: '2026-12-01' },
  { id: 106, shop: 4, name: 'Rear tyre 100/90-12 for Honda Scoopy', desc: 'Fits Scoopy 2017–2021. Fitting included at the shop.', category: 'Motor parts', price: 22, stock: 0, condition: 'New', art: 'bike', tone: 'green', photo: '', status: 'Sold out', created: '2026-11-15' },
];
initial.products = PRODUCT_SEED;
S.products ??= structuredClone(PRODUCT_SEED);

const P = { cat: 'All', sort: 'Latest' };
const MY_PRODUCT_SHOP = 1; // the Business/Seller workspace is MotoParts KH
const CONDITIONS = ['New', 'Used', 'Refurbished'];

const productById = id => S.products.find(p => p.id === id);
const ownedProduct = id => S.products.find(p => p.id === id && p.shop === MY_PRODUCT_SHOP && p.status !== 'Removed');
const shopFor = p => S.shops.find(s => s.id === p.shop) || S.shops[0];
const priceHtml = n => `$${Number(n).toLocaleString()} <small>${riel(n)}</small>`;
const isSold = p => p.status === 'Sold out' || p.stock <= 0;

function pArt(p) {
  return `<div class="product-art ${esc(p.tone || '')}">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" style="width:100%;height:100%;object-fit:cover">` : I(p.art || 'box')}</div>`;
}
function stockTag(p) { return isSold(p) ? tag('Sold out', 'red') : tag(`${p.stock} in stock`); }

/* ---------- buyer: browse products ---------- */

function setPcat(c) { P.cat = c; renderPage(); }
function setPsort(v) { P.sort = v; renderPage(); }

function browseProducts() {
  const list = S.products.filter(p => p.status !== 'Removed' && !p.hidden && matches(p) && (P.cat === 'All' || p.category === P.cat));
  const order = {
    'Price: low to high': (a, b) => a.price - b.price,
    'Price: high to low': (a, b) => b.price - a.price,
    'Trust score': (a, b) => (Number(shopScore(b.shop)) || 0) - (Number(shopScore(a.shop)) || 0),
    Latest: (a, b) => String(b.created).localeCompare(String(a.created)),
  };
  return list.sort((a, b) => isSold(a) - isSold(b) || order[P.sort](a, b));
}

function productDetail(id) {
  const p = productById(id); if (!p) return;
  const s = shopFor(p), mine = hasPermission('inventory:manage') && p.shop === MY_PRODUCT_SHOP;
  openModal('Product details', `<div class="pdetail">${pArt(p)}
    <h3>${esc(p.name)}</h3>
    <div class="pprice">${priceHtml(p.price)}</div>
    <div class="ptags">${tag(p.category, 'purple')}${tag(p.condition, p.condition === 'New' ? '' : 'orange')}${stockTag(p)}</div>
    <p>${esc(p.desc) || '<span class="muted">No description.</span>'}</p>
    <div class="side-item">${avatar(s.initial, s.color)}<div class="info"><strong>${esc(s.name)} ${shopTrustBadge(s.id)}</strong><small>${esc(s.cat)} · ${esc(s.distance)} · ${esc(s.status)}</small></div>${mine ? '' : btn('Check seller', `closeModal();openShopTrust(${s.id})`, 'shield', 'small')}</div>
    ${mine ? '' : `<p class="muted psafe">${I('shield')} Pay by KHQR or cash when you receive the item. Never send a deposit to a shop you can't verify.</p>`}
  </div>`, mine ? btn('Edit', `productModal(${p.id})`, 'settings', 'primary') : (isSold(p) ? '' : btn('Message shop', `askProduct(${p.id})`, 'message', 'primary')));
}

function askProduct(id) { if (!hasPermission('shop:browse') || !hasPermission('messages:use')) return;
  const p = productById(id); if (!p || p.hidden || p.status === 'Removed' || isSold(p)) return;
  (S.messages[p.shop] ??= []).push({ text: `Hi! Is "${p.name}" ($${p.price}) still available?`, me: true, time: nowT(), d: new Date().toDateString(), ts: Date.now(), read: false });
  autoReply(p.shop); closeModal(); openChat(p.shop);
}

/* ---------- seller: manage own products ---------- */

function sellerProducts() {
  return S.products.filter(p => p.shop === MY_PRODUCT_SHOP && p.status !== 'Removed');
}

function moderationProducts() {
  return S.products.filter(p => p.status !== 'Removed' && matches(p));
}

function toggleProductVisibility(id) {
  const product = productById(id);
  if (!canAdminEdit('admin:edit-products') || !product || product.status === 'Removed') return;
  product.hidden = !product.hidden;
  save();
  renderPage();
  notify(product.hidden ? 'Product hidden from the shop' : 'Product restored to the shop');
}

function editableProduct(id, adminEdit) {
  if (adminEdit) {
    const product = canAdminEdit('admin:edit-products') && productById(id);
    return product && product.status !== 'Removed' ? product : null;
  }
  return hasPermission('inventory:manage') ? ownedProduct(id) : null;
}

function productModal(id, adminEdit = false) {
  const p = id ? editableProduct(id, adminEdit) : null;
  if (id ? !p : adminEdit || !hasPermission('inventory:manage')) return;
  uploadData = p?.photo || '';
  const v = k => esc(p ? p[k] : '');
  openModal(p ? 'Edit product' : 'Add a product', `<form onsubmit="saveProduct(event${p ? ',' + p.id + ',' + adminEdit : ''})">
    <div class="formrow"><label for="pName">Product name *</label><input class="field" id="pName" name="name" required maxlength="90" value="${v('name')}" placeholder="e.g. Honda Click drive belt"></div>
    <div class="formrow"><label for="pDesc">Description</label><textarea class="field" id="pDesc" name="desc" rows="3" maxlength="500" placeholder="Model, size, warranty, pickup or delivery…">${v('desc')}</textarea></div>
    <div class="formgrid">
      <div class="formrow"><label for="pCat">Category</label><select class="field" id="pCat" name="category">${cat.slice(1).map(([c]) => `<option ${p?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="formrow"><label for="pCond">Condition</label><select class="field" id="pCond" name="condition">${CONDITIONS.map(c => `<option ${p?.condition === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    </div>
    <div class="formgrid">
      <div class="formrow"><label for="pPrice">Price (USD) *</label><input class="field" id="pPrice" name="price" type="number" required min="0.01" max="100000" step="0.01" value="${v('price')}" placeholder="18"></div>
      <div class="formrow"><label for="pStock">Stock *</label><input class="field" id="pStock" name="stock" type="number" required min="0" max="100000" step="1" value="${p ? p.stock : 1}"></div>
    </div>
    <label class="upload" for="photo" id="uploadLabel">${uploadData ? `<img src="${esc(uploadData)}" alt="Photo preview"><div>Change photo</div>` : `${I('image')}<div>Add a product photo (optional)</div><small>JPG, PNG or WEBP · Max 2 MB</small>`}</label>
    <input type="file" accept="image/jpeg,image/png,image/webp" id="photo" hidden onchange="previewPhoto(this)">
    <div class="formrow" style="margin-top:13px"><small>Demo only: products are saved in this browser.</small></div>
    <button class="btn primary" style="width:100%" type="submit">${I(p ? 'check' : 'plus')} ${p ? 'Save changes' : 'List product'}</button>
  </form>`);
}

function saveProduct(e, id, adminEdit = false) {
  e.preventDefault();
  const p = id ? editableProduct(id, adminEdit) : null;
  if (id ? !p : adminEdit || !hasPermission('inventory:manage')) return;
  const f = new FormData(e.target), c = f.get('category'), stock = Math.max(0, Math.floor(Number(f.get('stock')) || 0));
  const data = { name: f.get('name').trim(), desc: (f.get('desc') || '').trim(), category: c, condition: f.get('condition'), price: Number(f.get('price')), stock, photo: uploadData, art: cat.find(x => x[0] === c)?.[1] || 'box', status: stock > 0 ? 'Active' : 'Sold out' };
  if (!data.name || !(data.price > 0)) { notify('Add a name and a price'); return; }
  if (adminEdit && p.stock === stock && p.status === 'Sold out') data.status = p.status;
  if (p) Object.assign(p, data);
  else S.products.unshift({ id: Date.now(), shop: MY_PRODUCT_SHOP, tone: ['green', 'purple', 'orange'][S.products.length % 3], created: new Date().toISOString().slice(0, 10), ...data });
  uploadData = ''; save(); closeModal();
  if (adminEdit || S.page === 'my-products') renderPage(); else go('my-products');
  notify(p ? 'Product updated' : 'Product listed');
}

function toggleSold(id) { if (!hasPermission('inventory:manage')) return;
  const p = ownedProduct(id); if (!p) return;
  if (isSold(p)) { p.status = 'Active'; if (p.stock <= 0) p.stock = 1; } else p.status = 'Sold out';
  save(); renderPage(); notify(isSold(p) ? 'Marked as sold out' : 'Back in stock');
}

function deleteProductConfirm(id) { if (!hasPermission('inventory:manage')) return;
  const p = ownedProduct(id); if (!p) return;
  openModal('Delete product?', `<p class="muted">"${esc(p.name)}" will be removed from your shop.</p>`, btn('Cancel', 'closeModal()', '', 'ghost') + btn('Delete', `deleteProduct(${id})`, 'trash', 'danger'));
}
function deleteProduct(id) { if (!hasPermission('inventory:manage') || !ownedProduct(id)) return; S.products = S.products.filter(p => p.id !== id); save(); closeModal(); renderPage(); notify('Product deleted'); }

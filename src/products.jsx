import React, { useState } from 'react';
import { Avatar, Icon } from './ui.jsx';

const sortOptions = ['Latest', 'Price: low to high', 'Price: high to low', 'Trust score'];

function Heading({ title, description, children }) {
  return <div className="heading"><div><h1>{title}</h1><p>{description}</p></div>{children}</div>;
}

function Empty({ title, children }) {
  return <div className="panel empty"><Icon name="box" /><h3>{title}</h3><p>{children}</p></div>;
}

function Tag({ tone = '', children }) {
  return <span className={'tag ' + tone}>{children}</span>;
}

function Price({ amount }) {
  return <div className="pprice">${Number(amount).toLocaleString()} <small>{riel(amount)}</small></div>;
}

function ProductArt({ product }) {
  return <div className={'product-art ' + (product.tone || '')}>
    {product.photo ? <img src={product.photo} alt={product.name}
      style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon name={product.art} />}
  </div>;
}

function ProductTags({ product, showCategory }) {
  const sold = isSold(product);
  return <div className="ptags">
    {showCategory && <Tag tone="purple">{product.category}</Tag>}
    <Tag tone={product.condition === 'New' ? '' : 'orange'}>{product.condition}</Tag>
    <Tag tone={sold ? 'red' : ''}>{sold ? 'Sold out' : product.stock + ' in stock'}</Tag>
    {product.hidden && <Tag tone="orange">Hidden by admin</Tag>}
  </div>;
}

function ProductCard({ product }) {
  const shop = shopFor(product);
  const sold = isSold(product);
  const showDetails = () => productDetail(product.id);
  return <article className={'panel pcard' + (sold ? ' sold' : '')}>
    <button className="pcard-art" aria-label={'View ' + product.name} onClick={showDetails}>
      <ProductArt product={product} />
    </button>
    <div className="pbody">
      <strong className="pname">{product.name}</strong>
      <Price amount={product.price} />
      <ProductTags product={product} />
      <button className="pshop" title="Check this seller" onClick={() => openShopTrust(shop.id)}>
        <Avatar account={shop} small /><span>{shop.name}</span>
        <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: shopTrustBadge(shop.id) }} />
      </button>
    </div>
    <div className="pactions">
      <button className="btn small ghost" onClick={showDetails}>Details</button>
      {!sold && <button className="btn small primary" onClick={() => askProduct(product.id)}>
        <Icon name="message" />Message
      </button>}
    </div>
  </article>;
}

export function BuyerCatalog() {
  const products = browseProducts();
  return <>
    <Heading title="Shop products" description="Browse what local shops are selling. Check each shop’s trust score before you pay." />
    <div className="categories">
      {cat.map(([category, icon]) => <button key={category} aria-pressed={category === P.cat}
        className={'category' + (category === P.cat ? ' active' : '')} onClick={() => setPcat(category)}>
        <span className="cat-icon"><Icon name={icon} /></span>{category}
      </button>)}
    </div>
    <div className="ptoolbar"><span className="muted">{products.length} {products.length === 1 ? 'product' : 'products'}</span>
      <span className="spacer" /><label className="muted" htmlFor="psort">Sort</label>
      <select className="field psort" id="psort" value={P.sort} onChange={event => setPsort(event.target.value)}>
        {sortOptions.map(option => <option key={option}>{option}</option>)}
      </select>
    </div>
    {products.length ? <div className="pgrid">
      {products.map(product => <ProductCard key={product.id} product={product} />)}
    </div> : <Empty title="No products found">Try another category or search.</Empty>}
  </>;
}

function InventoryRow({ product }) {
  const sold = isSold(product);
  return <article className={'panel prow' + (sold ? ' sold' : '')}>
    <ProductArt product={product} />
    <div className="info"><strong className="pname">{product.name}</strong>
      <Price amount={product.price} /><ProductTags product={product} showCategory />
    </div>
    <div className="pactions">
      <button className="btn small" onClick={() => productModal(product.id)}><Icon name="settings" />Edit</button>
      <button className="btn small" onClick={() => toggleSold(product.id)}>
        <Icon name={sold ? 'plus' : 'check'} />{sold ? 'Back in stock' : 'Mark sold out'}
      </button>
      <button className="btn small danger" onClick={() => deleteProductConfirm(product.id)}><Icon name="trash" />Delete</button>
    </div>
  </article>;
}

function Stat({ title, value, icon, description }) {
  return <div className="panel stat"><div className="stat-icon"><Icon name={icon} /></div>
    <div className="muted" style={{ fontSize: 12 }}>{title}</div>
    <div className="value">{value}</div><small>{description}</small>
  </div>;
}

export function SellerInventory() {
  const inventory = sellerProducts();
  const products = inventory.filter(matches).sort((a, b) => String(b.created).localeCompare(String(a.created)));
  return <>
    <Heading title="My products" description="Manage the products that buyers can find and message you about.">
      <button className="btn primary" onClick={() => productModal()}><Icon name="plus" />Add product</button>
    </Heading>
    <div className="statgrid">
      <Stat title="Products listed" value={inventory.length} icon="store" description="In your shop" />
      <Stat title="Available" value={inventory.filter(product => !isSold(product) && !product.hidden).length}
        icon="check" description="Buyers can message you" />
      <Stat title="Sold out" value={inventory.filter(isSold).length} icon="box" description="Out of stock" />
      <Stat title="Trust score" value={shopScore(MY_PRODUCT_SHOP)} icon="shield" description="Shown on every product" />
    </div>
    {products.length ? <div className="stack">
      {products.map(product => <InventoryRow key={product.id} product={product} />)}
    </div> : <Empty title={inventory.length ? 'No matching products' : 'No products yet'}>
      {inventory.length ? 'Try a different search.' : 'Add your first product so buyers can find it.'}
    </Empty>}
  </>;
}

export function AdminProducts() {
  const [visibility, setVisibility] = useState('All');
  const listings = moderationProducts();
  const filter = product => visibility === 'All' || (visibility === 'Hidden' ? product.hidden : !product.hidden);
  const products = listings.filter(filter);
  return <>
    <Heading title="Product moderation" description="Review listings and control which products appear in the buyer catalog." />
    <div className="admin-content-tabs" role="group" aria-label="Filter product listings by visibility">
      {['All', 'Visible', 'Hidden'].map(option => {
        const count = option === 'All' ? listings.length : listings.filter(product => option === 'Hidden' ? product.hidden : !product.hidden).length;
        return <button key={option} aria-pressed={visibility === option} onClick={() => setVisibility(option)}>
          {option} ({count})
        </button>;
      })}
    </div>
    {products.length ? <div className="panel"><div className="tablewrap">
      <table>
        <thead><tr><th>Product</th><th>Shop</th><th>Price</th><th>Availability</th><th>Visibility</th><th>Action</th></tr></thead>
        <tbody>{products.map(product => <tr key={product.id}>
          <td><strong>{product.name}</strong><br /><small>{product.category}</small></td>
          <td>{shopFor(product).name}</td><td><Price amount={product.price} /></td>
          <td>{isSold(product) ? 'Sold out' : product.stock + ' in stock'}</td>
          <td><Tag tone={product.hidden ? 'orange' : ''}>{product.hidden ? 'Hidden' : 'Visible'}</Tag></td>
          <td>{canAdminEdit('admin:edit-products') ? <div className="tactions">
            <button className="btn small" onClick={() => productModal(product.id, true)}>Edit</button>
            <button className={'btn small' + (product.hidden ? '' : ' danger')}
              onClick={() => toggleProductVisibility(product.id)}>{product.hidden ? 'Restore' : 'Hide'}</button>
          </div> : <span className="admin-readonly">View only</span>}</td>
        </tr>)}</tbody>
      </table>
    </div></div> : <Empty title="No products found">Try a different search.</Empty>}
  </>;
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { BuyerCatalog, SellerInventory, AdminProducts } from './products.jsx';
import { Avatar, Icon } from './ui.jsx';
import { AdminOverview, AdminPageContext } from './admin.jsx';
import '../css/admin.css';
import '../css/navigation.css';
import { accountRequest, AdminAccounts, Login } from './auth.jsx';

import { canAccessPage, guestPermissions } from '../shared/permissions.js';

const guestAccount = { id: 'guest', email: '', role: 'buyer', guest: true, permissions: guestPermissions };
const isGuest = () => Boolean(window.trustCheckAccount?.guest);

// The sign-in screen opens over the page, so a guest keeps their place if they close it.
let loginRoot = null;
function closeLogin() {
  loginRoot?.unmount();
  document.getElementById('loginOverlay')?.remove();
  loginRoot = null;
}
function showLogin(register) {
  closeLogin();
  const overlay = document.createElement('div');
  overlay.id = 'loginOverlay';
  overlay.className = 'account-overlay';
  document.body.append(overlay);
  loginRoot = createRoot(overlay);
  loginRoot.render(<Login initialRegister={register} onCancel={closeLogin}
    onSignIn={() => window.location.reload()} />);
}
window.trustCheckShowLogin = showLogin;

function NavigationGroup({ title, entries, onNavigate, mobile }) {
  const trustPage = { buyer: 'trust', seller: 'my-trust', admin: 'admin-trust' }[S.role];
  const visibleEntries = entries.filter(([page]) => canOpenPage(page));
  if (!visibleEntries.length) return null;
  return <section className="sidegroup" aria-label={title}>
    <h2 className="eyebrow">{title}</h2>
    {visibleEntries.map(([page, icon, label]) => {
      const active = S.page === page || (S.page === 'trust-profile' && page === trustPage);
      const count = page === 'chat' ? unreadTotal() : navCount(page);
      return <button key={page} className={active ? 'nav active' : 'nav'}
        aria-current={active ? 'page' : undefined} onClick={() => { onNavigate?.(); go(page); }}>
        <Icon name={icon} /><span className="nav-label">{label}</span>
        {page === 'chat' ? <span className="count" id={mobile ? undefined : 'chatCount'} hidden={!count && mobile}
          style={count ? undefined : { display: 'none' }}>{count}</span> :
          count > 0 && <span className="count">{count}</span>}
      </button>;
    })}
  </section>;
}

function Sidebar({ mobile = false, onClose }) {
  const account = acct();
  const admin = S.role === 'admin';
  const workspaceNavigation = permittedNav(navs);
  const settingsPages = ['admin-accounts', 'admin-settings'];
  const groupProps = { mobile, onNavigate: onClose };
  const act = callback => () => { onClose?.(); callback(); };
  return <aside className={'sidebar' + (mobile ? ' sidebar-drawer' : '')} id={mobile ? undefined : 'sidebar'}>
    <div className="sidebar-header">
      <div className="brand">
        <div className="logo"><Icon name="shield" /></div>
        <strong>Trust<span>Check</span></strong>
      </div>
      {mobile && <button className="nav-icon" aria-label="Close navigation" onClick={onClose}><Icon name="x" /></button>}
    </div>
    <div className="sidebar-workspace"><Icon name={admin ? 'shield' : 'store'} />
      <span>{isGuest() ? 'Guest workspace' : roleNames[S.role]}</span>
    </div>
    <nav className="sidebar-links" aria-label="Workspace pages">
      <NavigationGroup {...groupProps} title={admin ? 'Marketplace' : 'Workspace'}
        entries={admin ? workspaceNavigation.filter(([page]) => !settingsPages.includes(page)) : workspaceNavigation} />
      <NavigationGroup {...groupProps} title="Trust & safety" entries={permittedNav(trustNavs)} />
      {admin && <NavigationGroup {...groupProps} title="Administration"
        entries={workspaceNavigation.filter(([page]) => settingsPages.includes(page))} />}
    </nav>
    <div className="sidebar-footer">
      {mobile && hasPermission('notifications:read') && <button className="nav" onClick={act(notifications)}>
        <Icon name="bell" /><span className="nav-label">Notifications</span>
      </button>}
      <button className="nav" onClick={act(showSettings)}><Icon name="settings" /><span className="nav-label">Preferences</span></button>
      <div className="sidebar-account">
        <button className="sidebar-profile" aria-label={mobile ? 'Account settings' : 'Account menu'}
          onClick={mobile ? act(() => isGuest() ? showLogin(false) : go('settings')) : profileMenu}>
          <Avatar account={account} small />
          <span className="sidebar-account-text"><strong>{account.name}</strong>
            <small>{isGuest() ? 'Browsing as a guest' : window.trustCheckAccount.email}</small></span>
        </button>
        <button className="nav-icon" onClick={act(isGuest() ? () => showLogin(false) : logoutModal)}
          title={isGuest() ? 'Sign in' : 'Log out'} aria-label={isGuest() ? 'Sign in' : 'Log out'}>
          <Icon name={isGuest() ? 'arrow' : 'logout'} />
        </button>
      </div>
    </div>
  </aside>;
}

function ThemeButton() {
  const dark = S.theme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return <button type="button" className="nav-icon theme-button" title={label} aria-label={label} onClick={theme}>
    <Icon name={dark ? 'sun' : 'moon'} />
  </button>;
}

function Topbar({ onOpenNavigation }) {
  return <header className="topbar" id="topbar">
    <button className="nav-icon mobilebrand" onClick={onOpenNavigation} aria-label="Open navigation"
      aria-haspopup="dialog" aria-controls="mobileSidebar">
      <Icon name="menu" />
    </button>
    <div className="search"><Icon name="search" />
      <input id="searchInput" aria-label="Search" value={query}
        placeholder={S.role === 'admin' ? 'Search this workspace…' : 'Search TrustCheck…'}
        onChange={event => search(event.target.value)} />
    </div>
    <div className="topbar-actions">
      <ThemeButton />
      {hasPermission('notifications:read') && <button className="nav-icon topbar-notifications" title="Notifications"
        aria-label="Notifications" onClick={notifications}><Icon name="bell" /></button>}
      {isGuest()
        ? <button className="btn small topbar-signin" onClick={() => showLogin(false)}>Sign in</button>
        : <button className="topavatar" onClick={profileMenu} aria-label="Account menu">
          <Avatar account={acct()} small /><Icon name="down" />
        </button>}
      {hasPermission('requests:own') && <div className="desktop-create">
        <button className="btn primary" onClick={() => requestModal()}><Icon name="plus" />Find a product</button>
      </div>}
    </div>
  </header>;
}

function MobileSidebar({ open, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    const desktop = window.matchMedia('(min-width: 721px)');
    const closeOnDesktop = event => { if (event.matches) onClose(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [open, onClose]);

  function close() {
    dialog.current.close();
    onClose();
  }

  return <dialog ref={dialog} className="mobile-sidebar" id="mobileSidebar" aria-label="Workspace navigation"
    onClose={onClose} onClick={event => { if (event.target === dialog.current) close(); }}>
    {open && <Sidebar mobile onClose={close} />}
  </dialog>;
}

function MobileNavigation({ onOpenNavigation }) {
  return <nav className="mobile-nav" id="mobileNav" aria-label="Workspace navigation">
    {mobileNav().map(([page, icon, label]) => <button key={page}
      className={page === 'new' ? 'new' : S.page === page ? 'active' : ''}
      aria-current={S.page === page ? 'page' : undefined}
      aria-label={page === 'new' ? 'Post a request' : undefined}
      onClick={page === 'new' ? () => requestModal() : page === 'settings-mobile' ? onOpenNavigation : () => go(page)}>
      <Icon name={icon} />{page === 'new' ? null : label}
    </button>)}
  </nav>;
}

// The existing marketplace and trust templates share their DOM event handlers
// with the demo dialogs. Keep their markup intact while React manages the route.
function Page({ view }) {
  const isAdminPage = view.page === 'admin' || view.page.startsWith('admin-') ||
    (view.page && window.trustCheckAccount?.role === 'admin' && ['settings', 'trust-profile'].includes(view.page));
  const className = isAdminPage ? 'page admin-page' : view.page === 'discover' ? 'page immersive' : 'page';
  const Content = {
    admin: AdminOverview,
    products: BuyerCatalog,
    'my-products': SellerInventory,
    'admin-products': AdminProducts,
    'admin-accounts': AdminAccounts,
  }[view.page];

  if (isAdminPage) return <div className={className} id="page">
    <AdminPageContext page={view.page} />
    {Content ? <Content /> : <div key={view.revision} className="admin-page-content"
      dangerouslySetInnerHTML={{ __html: view.markup }} />}
  </div>;

  return Content
    ? <div className={className} id="page"><Content /></div>
    : <div key={view.revision} className={className} id="page"
      dangerouslySetInnerHTML={{ __html: view.markup }} />;
}

function App() {
  const [shellRevision, setShellRevision] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobileNavigation = useCallback(() => setMobileOpen(false), []);
  const openMobileNavigation = useCallback(() => setMobileOpen(true), []);
  const [view, setView] = useState({ page: '', markup: '', revision: 0 });
  window.trustCheckView = {
    renderShell: () => flushSync(() => setShellRevision(revision => revision + 1)),
    renderPage: (page, markup) => flushSync(() => setView(previous => ({ page, markup, revision: previous.revision + 1 }))),
  };
  return <>
    <div className={shellRevision > 0 && S.role === 'admin' ? 'shell admin-shell' : 'shell'}>
      {shellRevision > 0 && <Sidebar />}
      <main className="main">
        {shellRevision > 0 && <Topbar onOpenNavigation={openMobileNavigation} />}
        <Page view={view} />
      </main>
    </div>
    {shellRevision > 0 && <>
      <MobileNavigation onOpenNavigation={openMobileNavigation} />
      <MobileSidebar open={mobileOpen} onClose={closeMobileNavigation} />
    </>}
    <dialog className="modal" id="modal" />
    <div className="story-view" id="story" role="dialog" aria-label="Story viewer" />
    <div className="menu" id="menu" role="menu" />
    <div className="msgfab" id="msgFab" />
    <div className="toast" id="toast" role="status" />
  </>;
}

try {
  const storedTheme = JSON.parse(localStorage.getItem('rokme-v2') || '{}')?.theme;
  document.body.classList.toggle('light', storedTheme === 'light');
} catch {
  // An unavailable preference store leaves the default theme in place.
}

const root = createRoot(document.getElementById('root'));

async function loadDemo() {
  for (const name of ['data', 'analysis', 'avatars', 'rok', 'products', 'trust', 'guest']) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = import.meta.env.BASE_URL + 'js/' + name + '.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Unable to load ' + name + '.js'));
      document.head.append(script);
    });
  }
}

function showStartupError(error) {
  console.error(error);
  root.render(<main className="page"><h1>TrustCheck could not start</h1><p>Reload the page to try again.</p></main>);
}

async function openWorkspace(user) {
  Object.defineProperty(window, 'trustCheckAccount', {
    value: Object.freeze({ ...user, permissions: Object.freeze(user.permissions) }),
  });
  Object.defineProperty(window, 'trustCheckCanAccessPage', {
    value: page => canAccessPage(user.permissions, page),
  });
  window.trustCheckSignOut = async () => {
    try {
      await accountRequest('auth/logout', { method: 'POST', body: {} });
      window.location.replace(user.role === 'admin' ? '/panel/login' : '/');
    } catch (error) {
      notify(error.message);
    }
  };
  flushSync(() => root.render(<App />));
  try {
    await loadDemo();
  } catch (error) {
    showStartupError(error);
    return;
  }

  async function checkSession() {
    try {
      const session = await accountRequest('auth/session');
      if (user.guest) {
        if (session.user) window.location.reload();
        return;
      }
      if (session.user?.id !== user.id || session.user.role !== user.role ||
        session.user.permissions.join('|') !== user.permissions.join('|')) window.location.reload();
    } catch (error) {
      console.error(error);
    }
  }
  window.addEventListener('focus', checkSession);
  window.setInterval(checkSession, 60_000);
}

root.render(<main className="account-screen"><p role="status">Loading TrustCheck?</p></main>);
accountRequest('auth/session').then(({ user }) => {
  if (['/panel/login', '/panel/login/'].includes(window.location.pathname)) {
    const openAdmin = () => window.location.replace('/');
    if (user?.role === 'admin') return openAdmin();
    root.render(<Login adminOnly onSignIn={openAdmin} />);
    return;
  }
  return openWorkspace(user || guestAccount);
}).catch(showStartupError);

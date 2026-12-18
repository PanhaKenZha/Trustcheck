import React, { useEffect, useState } from 'react';
import { guestPermissions, rolePermissions } from '../shared/permissions.js';

export async function accountRequest(path, { method = 'GET', body } = {}) {
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

export function Login({ onSignIn, onCancel, initialRegister = false, adminOnly = false }) {
  const [register, setRegister] = useState(initialRegister);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const endpoint = adminOnly ? 'admin/login' : register ? 'auth/register' : 'auth/login';
      const { user } = await accountRequest(endpoint, {
        method: 'POST',
        body: { email: form.get('email'), password: form.get('password') },
      });
      onSignIn(user);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <main className="account-screen">
    <section className="panel pad account-card">
      <div className="brand"><strong>Trust<span style={{ color: 'var(--accent)' }}>Check</span></strong></div>
      <h1>{adminOnly ? 'Admin sign in' : register ? 'Create a buyer account' : 'Sign in'}</h1>
      <form key={String(register)} onSubmit={submit}>
        <div className="formrow"><label htmlFor="accountEmail">Email</label>
          <input className="field" id="accountEmail" name="email" autoComplete="email" type="email" required maxLength={254} />
        </div>
        <div className="formrow"><label htmlFor="accountPassword">Password</label>
          <input className="field" id="accountPassword" name="password" type="password" required maxLength={128}
            minLength={register ? 12 : undefined} autoComplete={register ? 'new-password' : 'current-password'} />
          {register && <small>Use at least 12 characters.</small>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {adminOnly ? <a className="link" href="/">Back to TrustCheck</a> : <>
        <button className="link" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
          {register ? 'Already have an account? Sign in' : 'New here? Create a buyer account'}
        </button>
        {onCancel && <button className="link" disabled={busy} onClick={onCancel}>Continue browsing as a guest</button>}
      </>}
    </section>
  </main>;
}

const roleNames = { buyer: 'Buyer', seller: 'Seller', admin: 'Admin' };

function PermissionForm({ permission, onSave, onCancel, busy, error }) {
  const editing = Boolean(permission);
  const [code, setCode] = useState(permission?.code || '');
  const [label, setLabel] = useState(permission?.label || '');
  const [roles, setRoles] = useState(permission?.roles || []);

  function submit(event) {
    event.preventDefault();
    onSave(permission, { code, label, roles });
  }

  return <form className="panel pad stack" onSubmit={submit}>
    <h3>{editing ? 'Edit permission' : 'Create permission'}</h3>
    <div className="formgrid">
      <div className="formrow">
        <label htmlFor="permissionCode">Permission key</label>
        <input id="permissionCode" className="field" value={code} required readOnly={editing} maxLength={64}
          placeholder="orders:refund" onChange={event => setCode(event.target.value)} />
      </div>
      <div className="formrow">
        <label htmlFor="permissionLabel">Permission label</label>
        <input id="permissionLabel" className="field" value={label} required maxLength={100}
          onChange={event => setLabel(event.target.value)} />
      </div>
    </div>
    <fieldset style={{ border: 0, margin: 0, padding: 0 }} disabled={busy || permission?.locked}>
      <legend>Grant to roles</legend>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {Object.entries(roleNames).map(([role, name]) => <label key={role} className="row">
          <input type="checkbox" checked={roles.includes(role)}
            onChange={event => setRoles(event.target.checked ? [...roles, role] : roles.filter(entry => entry !== role))} />
          {name}
        </label>)}
      </div>
    </fieldset>
    {permission?.locked && <p className="muted">Account management access stays with administrators.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="row">
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Saving?' : 'Save permission'}</button>
      <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
    </div>
  </form>;
}

function RolePermissions({ permissions, onUpdated }) {
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const columns = { guest: 'Guest', ...roleNames };

  function openEditor(permission) {
    setEditor({ permission });
    setError('');
    setNotice('');
  }

  async function save(permission, body) {
    setBusy(true);
    setError('');
    try {
      const path = permission ? 'admin/permissions/' + encodeURIComponent(permission.code) : 'admin/permissions';
      const data = await accountRequest(path, { method: permission ? 'PATCH' : 'POST', body });
      onUpdated(data.permissions);
      setEditor(null);
      setNotice(permission ? 'Permission updated.' : 'Permission created.');
      if (data.user.permissions.join('|') !== window.trustCheckAccount.permissions.join('|')) {
        window.location.reload();
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel stack">
    <div className="tabletitle">
      <h2>Permissions by role</h2>
      <p>Edit built-in permissions to change feature access. Custom permissions are available for future features to use.</p>
      {!editor && <button className="btn primary small" onClick={() => openEditor(null)}>Create permission</button>}
    </div>
    {notice && <p className="pad" role="status">{notice}</p>}
    {editor && <PermissionForm key={editor.permission?.code || 'new'} permission={editor.permission}
      onSave={save} onCancel={() => setEditor(null)} busy={busy} error={error} />}
    <div className="tablewrap">
      <table>
        <thead><tr><th scope="col">Permission</th>
          {Object.entries(columns).map(([role, name]) => <th scope="col" key={role}>{name}</th>)}
          <th scope="col">Action</th>
        </tr></thead>
        <tbody>{permissions.map(permission => <tr key={permission.code}>
          <th scope="row">{permission.label}<br /><small>{permission.code}</small></th>
          {Object.keys(columns).map(role => <td key={role}>
            {(role === 'guest' ? guestPermissions.includes(permission.code) : permission.roles.includes(role))
              ? 'Allowed' : <span aria-label="No access">?</span>}
          </td>)}
          <td><button className="btn small" aria-label={'Edit ' + permission.code} disabled={busy}
            onClick={() => openEditor(permission)}>Edit</button></td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

export function AdminAccounts() {
  const [section, setSection] = useState('accounts');
  const [users, setUsers] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([accountRequest('admin/accounts'), accountRequest('admin/permissions')]).then(([accounts, access]) => {
      if (active) {
        setUsers(accounts.users);
        setPermissions(access.permissions);
      }
    }).catch(error => {
      if (active) setNotice(error.message);
    });
    return () => { active = false; };
  }, []);

  async function updateRole(id, role) {
    setBusy(true);
    setNotice('');
    try {
      const { user } = await accountRequest('admin/accounts/' + id, { method: 'PATCH', body: { role } });
      setUsers(current => current.map(account => account.id === id ? user : account));
      setNotice('Role updated. The account holder will need to sign in again.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="heading"><div><h1>Accounts & permissions</h1>
      <p>Assign account roles and manage the permissions each role receives.</p></div></div>
    <div className="admin-content-tabs" role="group" aria-label="Account management view">
      <button aria-pressed={section === 'accounts'} onClick={() => setSection('accounts')}>Accounts</button>
      <button aria-pressed={section === 'permissions'} onClick={() => setSection('permissions')}>Permissions</button>
    </div>
    {notice && <p className="panel pad" role="status">{notice}</p>}
    {section === 'accounts' && (users ? <div className="panel admin-accounts-table"><div className="tablewrap"><table>
      <thead><tr><th>Email</th><th>Role</th><th>Permissions</th></tr></thead>
      <tbody>{users.map(user => <tr key={user.id}>
        <td>{user.email}</td>
        <td><select className="field" aria-label={'Role for ' + user.email} value={user.role}
          disabled={busy || user.id === window.trustCheckAccount.id}
          onChange={event => updateRole(user.id, event.target.value)}>
          <option value="buyer">Buyer</option><option value="seller">Seller</option><option value="admin">Admin</option>
        </select></td>
        <td>{permissions.filter(permission => permission.roles.includes(user.role)).map(permission => permission.label).join(', ')}</td>
      </tr>)}</tbody>
    </table></div></div> : !notice && <p role="status">Loading accounts...</p>)}
    {section === 'permissions' && (permissions ? <RolePermissions permissions={permissions} onUpdated={setPermissions} />
      : !notice && <p role="status">Loading permissions...</p>)}
  </>;
}

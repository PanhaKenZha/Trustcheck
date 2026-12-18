import React from 'react';
import { Icon } from './ui.jsx';

const editGrants = {
  'admin-requests': 'admin:edit-requests',
  'admin-shops': 'admin:verify-businesses',
  'admin-products': 'admin:edit-products',
  'admin-reports': 'admin:resolve-reports',
  'admin-scams': 'admin:review-scams',
  'admin-reviews': 'admin:review-reviews',
};

export function AdminPageContext({ page }) {
  const section = permittedNav(trustNavs).some(([route]) => route === page) || page === 'trust-profile'
    ? 'Trust & safety' : page === 'admin-accounts' || page === 'admin-settings' ? 'Administration' : 'Marketplace';
  const grant = editGrants[page];
  const readOnly = (grant && !canAdminEdit(grant)) || page === 'admin-users' || page === 'admin-trust';
  return <div className="admin-page-context">
    <div className="admin-crumb">
      {page !== 'admin' && canOpenPage('admin')
        ? <button className="link" onClick={() => go('admin')}>Admin console</button>
        : <span>Admin console</span>}
      <Icon name="chevron" /><span>{page === 'admin' ? 'Overview' : section}</span>
    </div>
    {readOnly && <span className="admin-readonly"><Icon name="shield" />View only</span>}
  </div>;
}

function Metric({ title, value, icon, page, tone }) {
  return <button className="panel admin-metric" onClick={() => go(page)}>
    <span className={'admin-metric-icon ' + tone}><Icon name={icon} /></span>
    <span><strong>{value}</strong><span className="admin-metric-label">{title}</span></span>
    <span className="admin-metric-arrow"><Icon name="chevron" /></span>
  </button>;
}

function RequestBreakdown({ requests }) {
  const states = ['Open', 'Fulfilled', 'Closed', 'Removed'].map(name => ({
    name, tone: name.toLowerCase(), count: requests.filter(request => request.status === name).length,
  }));
  return <section className="panel admin-dashboard-panel admin-breakdown">
    <div className="admin-section-heading"><div><h2>Request status</h2><p>Current marketplace requests</p></div></div>
    <div className="admin-breakdown-total"><strong>{requests.length}</strong> total requests</div>
    <div className="admin-distribution" aria-hidden="true">
      {states.filter(state => state.count).map(state => <span key={state.name} className={state.tone} style={{ flexGrow: state.count }} />)}
    </div>
    <dl className="admin-distribution-key">{states.map(state => <div key={state.name}>
      <dt><i className={state.tone} />{state.name}</dt><dd>{state.count}</dd>
    </div>)}</dl>
  </section>;
}

function RecentRequests({ requests }) {
  const recent = [...requests].sort((first, second) => second.id - first.id).slice(0, 5);
  return <section className="panel admin-dashboard-panel admin-recent">
    <div className="admin-section-heading"><div><h2>Recent requests</h2><p>Latest entries in the marketplace</p></div>
      <button className="btn small" onClick={() => go('admin-requests')}>View all<Icon name="chevron" /></button>
    </div>
    {recent.length ? <div className="tablewrap"><table>
      <thead><tr><th scope="col">Request</th><th scope="col">Buyer</th><th scope="col">Budget</th><th scope="col">Status</th></tr></thead>
      <tbody>{recent.map(request => <tr key={request.id}>
        <td><strong>{request.title}</strong><small>{request.category}</small></td>
        <td>{request.name}</td><td>{'$' + Number(request.budget).toFixed(2)}</td>
        <td><span className={'tag' + (request.status === 'Removed' ? ' red' : request.status === 'Open' ? '' : ' blue')}>{request.status}</span></td>
      </tr>)}</tbody>
    </table></div> : <p className="muted">No requests yet.</p>}
  </section>;
}

export function AdminOverview() {
  const pendingReports = S.reports.filter(report => report.status === 'Pending');
  const scamReports = allReports().filter(report => report.status === 'pending');
  const reviews = flaggedReviews();
  const verifications = TDB.verifications.filter(entry => entry.status === 'pending');
  const openRequests = S.requests.filter(request => request.status === 'Open');
  const metrics = [
    { title: 'Open requests', value: openRequests.length, icon: 'clipboard', page: 'admin-requests', tone: 'mint' },
    { title: 'Product listings', value: S.products.filter(product => product.status !== 'Removed').length, icon: 'box', page: 'admin-products', tone: 'lavender' },
    { title: 'Verified businesses', value: S.shops.filter(shop => shop.status === 'Verified').length, icon: 'store', page: 'admin-shops', tone: 'blue' },
    { title: 'Pending scam reports', value: scamReports.length, icon: 'flag', page: 'admin-scams', tone: 'orange' },
  ];
  const queues = [
    { title: 'Scam reports', detail: 'Community submissions awaiting a decision', tone: 'orange', count: scamReports.length, page: 'admin-scams', icon: 'alert' },
    { title: 'Flagged reviews', detail: 'Reviews flagged by authenticity checks', tone: 'lavender', count: reviews.length, page: 'admin-reviews', icon: 'star' },
    { title: 'Business verification', detail: 'Business and identity documents', tone: 'mint', count: verifications.length, page: 'admin-shops', icon: 'shield' },
    { title: 'Marketplace reports', detail: 'Reported requests and seller issues', tone: 'blue', count: pendingReports.length, page: 'admin-reports', icon: 'flag' },
  ].sort((first, second) => second.count - first.count);
  const totalPending = queues.reduce((sum, queue) => sum + queue.count, 0);

  return <>
    <div className="heading admin-overview-heading"><div><h1>Platform overview</h1>
      <p>Monitor marketplace activity, seller verification, and reports.</p></div>
      {canAdminEdit('admin:export-requests') && <button className="btn" onClick={exportCsv}>
        <Icon name="clipboard" />Export requests
      </button>}
    </div>
    <div className="admin-metrics">{metrics.map(metric => <Metric key={metric.title} {...metric} />)}</div>
    <div className="admin-dashboard-grid">
      <section className="panel admin-dashboard-panel admin-queue">
        <div className="admin-section-heading">
          <div><h2>Review queue</h2><p>Reports, reviews, and verification decisions</p></div>
          <span className="admin-queue-total">{totalPending} pending</span>
        </div>
        {queues.map(({ title, detail, count, page, icon, tone }) => <button className="admin-queue-row" key={page} onClick={() => go(page)}>
          <span className={'admin-queue-icon ' + tone}><Icon name={icon} /></span>
          <span className="admin-queue-label"><strong>{title}</strong><small>{detail}</small></span>
          <span className={'admin-queue-count' + (count ? ' pending' : '')}>{count}</span><Icon name="chevron" />
        </button>)}
      </section>
      <RequestBreakdown requests={S.requests} />
    </div>
    <RecentRequests requests={S.requests} />
  </>;
}

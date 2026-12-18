export const permissionLabels = Object.freeze({
  'marketplace:browse': 'Browse requests and stories',
  'shop:browse': 'Browse the product catalog',
  'trust:read': 'Use trust and safety tools',
  'requests:own': 'Post and manage own demo requests',
  'reviews:create': 'Write seller reviews',
  'reports:create': 'Submit scam and request reports',
  'social:interact': 'Like, save, follow, and comment',
  'messages:use': 'Send messages and manage conversations',
  'inventory:manage': 'Manage shop inventory',
  'offers:send': 'Respond to buyer requests',
  'shop:profile': 'Manage shop profile, verification, and stories',
  'notifications:read': 'Read workspace notifications',
  'feedback:send': 'Send platform feedback',
  'marketplace:moderate': 'View the admin marketplace console',
  'admin:edit-requests': 'Edit, remove, and restore requests',
  'admin:verify-businesses': 'Approve and revoke business verification',
  'admin:edit-products': 'Edit, hide, and restore product listings',
  'admin:resolve-reports': 'Resolve and reopen marketplace reports',
  'admin:review-scams': 'Confirm, reject, and reopen scam reports',
  'admin:review-reviews': 'Remove, approve, and restore flagged reviews',
  'admin:export-requests': 'Export marketplace requests',
  'admin:reset-demo': 'Reset marketplace demo data',
  'accounts:manage': 'View accounts and assign roles',
});

const browsing = ['marketplace:browse', 'shop:browse', 'trust:read'];
const member = ['social:interact', 'messages:use', 'notifications:read', 'feedback:send'];

export const guestPermissions = Object.freeze(browsing);
export const rolePermissions = Object.freeze({
  buyer: Object.freeze([...browsing, ...member, 'requests:own', 'reviews:create', 'reports:create']),
  seller: Object.freeze(['marketplace:browse', 'trust:read', ...member, 'reports:create',
    'inventory:manage', 'offers:send', 'shop:profile']),
  admin: Object.freeze(['notifications:read', 'feedback:send', 'marketplace:moderate', 'accounts:manage',
    'admin:edit-requests', 'admin:verify-businesses', 'admin:edit-products', 'admin:resolve-reports',
    'admin:review-scams', 'admin:review-reviews', 'admin:export-requests', 'admin:reset-demo']),
});

const pagePermissions = {
  feed: ['marketplace:browse'],
  discover: ['marketplace:browse'],
  products: ['shop:browse'],
  requests: ['requests:own'],
  offers: ['requests:own', 'offers:send'],
  chat: ['messages:use'],
  saved: ['social:interact'],
  seller: ['shop:profile'],
  'my-products': ['inventory:manage'],
  trust: ['trust:read'],
  checker: ['trust:read'],
  alerts: ['trust:read'],
  safety: ['trust:read'],
  'report-scam': ['reports:create'],
  'trust-profile': ['trust:read', 'marketplace:moderate'],
  'my-trust': ['shop:profile'],
  admin: ['marketplace:moderate'],
  'admin-requests': ['marketplace:moderate'],
  'admin-shops': ['marketplace:moderate'],
  'admin-products': ['marketplace:moderate'],
  'admin-users': ['marketplace:moderate'],
  'admin-accounts': ['accounts:manage'],
  'admin-reports': ['marketplace:moderate'],
  'admin-settings': ['marketplace:moderate'],
  'admin-scams': ['marketplace:moderate'],
  'admin-reviews': ['marketplace:moderate'],
  'admin-trust': ['marketplace:moderate'],
};

export function canAccessPage(permissions, page) {
  return page === 'settings' || (Object.hasOwn(pagePermissions, page) &&
    pagePermissions[page].some(permission => permissions.includes(permission)));
}

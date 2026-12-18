/* Guest browsing: visitors who are not signed in can look around the client
   pages, but anything that acts on their behalf asks them to sign in or
   create an account first. Loaded last, after rok.js, products.js and trust.js. */
(() => {
  if (!window.trustCheckAccount.guest) return;

  // Pages that only make sense with an account.
  const accountPages = { requests: 'see your requests', offers: 'see your offers', chat: 'message shops', saved: 'see saved requests', 'report-scam': 'report a scam' };

  // Actions that post, save, message or report on the visitor's behalf.
  const accountActions = {
    requestModal: 'post a request', createRequest: 'post a request',
    acceptOffer: 'accept an offer', toggleLike: 'like requests', toggleSave: 'save requests',
    addComment: 'comment', openChat: 'message shops', newChatModal: 'message shops',
    sendMessage: 'message shops', storyReply: 'reply to stories', toggleFollow: 'follow people',
    reviewModal: 'write a review', submitReview: 'write a review',
    goReport: 'report a scam', submitReport: 'report a scam', reportRequest: 'report a request',
    closeRequest: 'manage requests', feedbackModal: 'send feedback', askProduct: 'ask about a product',
    notifications: 'get notifications',
  };

  window.signInPrompt = reason => {
    closeMenu();
    openModal('Sign in to continue', `<div class="stack">
      <p class="muted">You need a TrustCheck account to ${esc(reason)}. Browsing shops, products and trust scores stays free without one.</p>
    </div>`, btn('Not now', 'closeModal()', '', 'ghost') +
      btn('Create account', 'closeModal();trustCheckShowLogin(true)', 'userplus') +
      btn('Sign in', 'closeModal();trustCheckShowLogin(false)', 'arrow', 'primary'));
  };

  for (const [name, reason] of Object.entries(accountActions)) {
    if (typeof window[name] !== 'function') continue;
    window[name] = () => signInPrompt(reason);
  }

  const openPage = window.go;
  window.go = page => accountPages[page] ? signInPrompt(accountPages[page]) : openPage(page);

  // The account menu becomes a sign-in menu.
  window.profileMenu = event => { event?.stopPropagation?.(); signInPrompt('use your account'); };
  window.logoutModal = () => trustCheckShowLogin(false);

  // A guest may land on an account page saved from an earlier visit.
  if (accountPages[S.page]) { S.page = 'feed'; render(); }
})();

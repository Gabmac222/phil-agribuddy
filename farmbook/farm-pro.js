(() => {
  'use strict';

  let api;

  async function open() {
    if (api.role() !== 'Farmer') return;
    const session = api.session();
    const ready = session.mode === 'online' && session.account?.profile;
    api.modal('Farm Pro', '<section class="ac-form" data-farm-pro>' +
      '<p>Farm Pro is an optional plan for commercial growers. The plan includes a private overview of your available and unavailable listings across categories. Basic market access is free.</p>' +
      '<div data-plan-content aria-live="polite">' + (ready ? '<p>Loading your plan…</p>' :
        '<p>' + (api.isShared() ? 'Sign in and complete your farmer profile to request access.' : 'Connect to the shared market to request access.') + '</p>') + '</div></section>');
    if (!ready) return;

    const panel = document.querySelector('[data-farm-pro]');
    const content = panel.querySelector('[data-plan-content]');
    const current = () => panel.isConnected && panel.closest('dialog')?.open &&
      session.uid === api.session().uid && api.role() === 'Farmer';

    try {
      const {status, listings} = await api.backend.readFarmPro();
      if (!current()) return;
      if (status === 'active') {
        const available = listings.filter(listing => !listing.closed);
        const byCategory = new Map();
        for (const listing of available) {
          byCategory.set(listing.category, (byCategory.get(listing.category) || 0) + 1);
        }
        content.innerHTML = '<h3>Your listing overview</h3><dl class="ac-summary">' +
          '<div><dt>Available</dt><dd>' + available.length + '</dd></div>' +
          '<div><dt>Unavailable</dt><dd>' + (listings.length - available.length) + '</dd></div></dl>' +
          (byCategory.size ? '<h4>Available by category</h4><dl class="ac-summary">' +
            [...byCategory].sort(([a],[b]) => a.localeCompare(b)).map(([category, count]) =>
              '<div><dt>' + api.escape(category) + '</dt><dd>' + count + '</dd></div>').join('') + '</dl>' : '');
        return;
      }
      const pending = '<p>Your access request is pending. Pricing will be confirmed before activation.</p>';
      if (status === 'requested') { content.innerHTML = pending; return; }

      content.innerHTML = '<p>Pricing is pending. Request early access if you’d like to use Farm Pro.</p>' +
        '<button class="primary" type="button">Request access</button><p role="status"></p>';
      const button = content.querySelector('button');
      button.onclick = async () => {
        if (!current()) return;
        button.disabled = true;
        try {
          const status = await api.backend.requestFarmPro();
          if (!current()) return;
          if (status === 'active') await open();
          else content.innerHTML = pending;
        } catch {
          if (!current()) return;
          button.disabled = false;
          content.querySelector('[role="status"]').textContent = 'Could not save the request. Try again.';
        }
      };
    } catch {
      if (current()) content.textContent = 'Could not load Farm Pro. Reopen the plan to try again.';
    }
  }

  window.FarmbookPro = {init:options => { api = options; }, open};
})();

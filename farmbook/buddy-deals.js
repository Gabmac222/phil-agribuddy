(() => {
  'use strict';
  const escape = text => String(text ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
  const money = value => '₱' + value.toLocaleString('en-PH', {maximumFractionDigits:2});

  function attach(panel, thread, item, api) {
    const uid = api.session().uid;
    const actionable = api.registered() && Boolean(api.session().account?.profile) && !api.observer();
    let rendered;
    function display(deal) {
      const signature = JSON.stringify(deal ?? null);
      if (rendered === signature) return;
      rendered = signature;
      const pending = deal?.status === 'pending';
      const own = deal?.by === uid;
      const canPropose = actionable && !pending && deal?.status !== 'accepted' && !item.closed;
      const status = {pending:'Awaiting response',accepted:'Deal agreed',declined:'Offer declined',withdrawn:'Offer withdrawn'};
      panel.innerHTML = `<details class="fb-listing-detail buddy-deal" ${deal ? 'open' : ''}>
        <summary>${deal ? status[deal.status] : 'Deal terms'}</summary>
        ${deal ? `<p><strong>${money(deal.totalCents / 100)} total</strong> · ${escape(deal.quantity)}</p>
          <p>${escape(deal.arrangement)}</p>` : ''}
        ${pending && actionable ? `<div class="buddy-actions">${own
          ? '<button type="button" class="fb-secondary" data-decision="withdrawn">Withdraw offer</button>'
          : `${item.closed ? '' : '<button type="button" class="fb-primary" data-decision="accepted">Accept offer</button>'}<button type="button" class="fb-secondary" data-decision="declined">Decline</button>`}</div>` : ''}
        ${pending && item.closed ? '<p>This listing is closed. The offer can still be declined or withdrawn.</p>' : ''}
        ${canPropose ? `<form class="buddy-form">
          <label>Quantity or service<input name="quantity" required maxlength="60" placeholder="e.g. 20 kg"></label>
          <label>Total price (₱)<input type="number" name="total" required min="0.01" max="999999999" step="0.01" inputmode="decimal"></label>
          <label>Pickup, delivery, or other terms<textarea name="arrangement" required maxlength="280" rows="2"></textarea></label>
          <button type="submit" class="fb-primary">Send offer</button></form>` : ''}
        </details>`;
      const form = panel.querySelector('form');
      if (form) form.onsubmit = async event => {
        event.preventDefault();
        const quantity = form.elements.quantity.value.trim();
        const arrangement = form.elements.arrangement.value.trim();
        if (!quantity || !arrangement) { api.toast('Enter the quantity and terms.'); return; }
        await submit(() => api.backend.proposeDeal(thread.id, {
          quantity, arrangement, totalCents:Math.round(Number(form.elements.total.value) * 100)
        }));
      };
      panel.querySelectorAll('[data-decision]').forEach(button => {
        button.onclick = () => submit(() => api.backend.respondDeal(thread.id, deal.id, button.dataset.decision));
      });
    }
    async function submit(action) {
      const buttons = [...panel.querySelectorAll('button')];
      if (buttons.some(button => button.disabled)) return;
      buttons.forEach(button => { button.disabled = true; });
      try { await action(); }
      catch { api.toast('The offer could not be saved. Check the live terms and try again.'); }
      finally { buttons.forEach(button => { button.disabled = false; }); }
    }
    display(thread.deal);
    return api.backend.watchDeal(thread.id, display, () => {
      panel.textContent = 'Deal terms could not be loaded. Reopen this conversation to reconnect.';
    });
  }

  window.BuddyDeals = {attach};
})();

(() => {
  'use strict';
  const escape = text => String(text ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
  const money = value => '₱' + value.toLocaleString('en-PH', {maximumFractionDigits:2});
  const deliveryStages = [
    ['scheduled', 'Scheduled', 'Mark scheduled'],
    ['picked-up', 'Picked up', 'Mark picked up'],
    ['in-transit', 'In transit', 'Mark in transit'],
    ['delivered', 'Delivered', 'Mark delivered']
  ];
  const deliveryLabel = status => deliveryStages.find(([key]) => key === status)?.[1];

  function deliveryMarkup(delivery, route, thread, api, actionable) {
    const member = api.session();
    const responding = route.kind === 'Looking for' && thread.buyerUid === member.uid;
    const transporter = route.kind === 'Selling' && thread.ownerUid === member.uid ||
      responding && member.account?.profile?.role === 'Transporter';
    const current = deliveryStages.findIndex(([key]) => key === delivery?.status);
    const next = deliveryStages[current + 1];
    const updated = delivery?.updatedAt?.toDate?.();
    return `<section class="buddy-delivery" aria-label="Delivery tracker">
      <h3>Delivery tracker</h3>
      <ol>${deliveryStages.map(([, label], index) => `<li${index === current ? ' aria-current="step"' : ''}${index < current ? ' class="completed"' : ''}>${label}</li>`).join('')}</ol>
      <p aria-live="polite">${current < 0 ? 'Awaiting scheduling.' :
        updated ? `Updated <time datetime="${updated.toISOString()}">${escape(updated.toLocaleString('en-PH', {dateStyle:'medium', timeStyle:'short'}))}</time>` : ''}</p>
      ${next && actionable && transporter ? `<button type="button" class="fb-secondary" data-delivery="${next[0]}">${next[2]}</button>` : ''}
      ${next && actionable && responding && !transporter ? '<p>Switch to Logistics / Transporter mode to update this delivery.</p>' : ''}
    </section>`;
  }

  function attach(panel, thread, item, api) {
    const uid = api.session().uid;
    const actionable = api.registered() && Boolean(api.session().account?.profile) && !api.observer();
    let rendered;
    let deal = thread.deal;
    let available = item.id ? !item.closed : null;
    let listing = item;
    function display() {
      const signature = JSON.stringify([deal ?? null, available, listing.category, listing.kind]);
      if (rendered === signature) return;
      rendered = signature;
      const pending = deal?.status === 'pending';
      const own = deal?.by === uid;
      const canPropose = actionable && !pending && deal?.status !== 'accepted' && available === true;
      const status = {pending:'Awaiting response',accepted:'Deal agreed',declined:'Offer declined',withdrawn:'Offer withdrawn'};
      const focused = Boolean(panel.querySelector('[data-delivery]:focus'));
      panel.innerHTML = `<details class="fb-listing-detail buddy-deal" ${deal ? 'open' : ''}>
        <summary>${deal ? status[deal.status] : 'Deal terms'}</summary>
        ${deal ? `<p><strong>${money(deal.totalCents / 100)} total</strong> · ${escape(deal.quantity)}</p>
          <p>${escape(deal.arrangement)}</p>` : ''}
        ${deal?.status === 'accepted' && listing.category === 'Logistics' ? deliveryMarkup(deal.delivery, listing, thread, api, actionable) : ''}
        ${pending && actionable ? `<div class="buddy-actions">${own
          ? '<button type="button" class="fb-secondary" data-decision="withdrawn">Withdraw offer</button>'
          : `${available !== true ? '' : '<button type="button" class="fb-primary" data-decision="accepted">Accept offer</button>'}<button type="button" class="fb-secondary" data-decision="declined">Decline</button>`}</div>` : ''}
        ${pending && available === false ? '<p>This listing is closed. The offer can still be declined or withdrawn.</p>' : ''}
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
      const delivery = panel.querySelector('[data-delivery]');
      if (delivery) {
        delivery.onclick = () => submit(() => api.backend.advanceDelivery(thread.id, deal.id, delivery.dataset.delivery),
          'The delivery update could not be saved. Check the current status and try again.');
      }
      if (focused) (delivery || panel.querySelector('summary'))?.focus();
    }
    async function submit(action, error = 'The offer could not be saved. Check the live terms and try again.') {
      const buttons = [...panel.querySelectorAll('button')];
      if (buttons.some(button => button.disabled)) return;
      buttons.forEach(button => { button.disabled = true; });
      try { await action(); }
      catch { api.toast(error); }
      finally { buttons.forEach(button => { button.disabled = false; }); }
    }
    display();
    const stopDeal = api.backend.watchDeal(thread.id, latest => {
      deal = latest;
      display();
    }, () => {
      stopListing();
      panel.textContent = 'Deal terms could not be loaded. Reopen this conversation to reconnect.';
    });
    const stopListing = api.backend.watchListingAvailability(thread.listingId, (latest, currentListing) => {
      available = latest;
      listing = currentListing || item;
      display();
    }, () => {
      available = null;
      display();
    });
    return () => {
      stopDeal();
      stopListing();
    };
  }

  window.BuddyDeals = {attach, deliveryLabel};
})();

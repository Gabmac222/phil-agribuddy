(() => {
  'use strict';
  let api;
  let feedStop;
  let dialogStop;
  const main = () => document.querySelector('#main');
  const modalRoot = () => document.querySelector('#market-dialog');
  const stopFeed = () => { feedStop?.(); feedStop = undefined; };
  const stopDialog = () => { dialogStop?.(); dialogStop = undefined; };
  const profileName = () => api.profile().name.trim().slice(0, 60);
  const writable = () => !api.observer() && (!api.shared() || (api.session().mode === 'online' && api.session().account?.isAnonymous === false));
  const scope = key => 'buddy.' + key;
  const read = (key, fallback) => api.load(scope(key), fallback);
  const write = (key, value) => api.save(scope(key), value);
  const byNewest = (a,b) => (b.time || 0) - (a.time || 0);
  const linkField = () => `<label>Video link (optional)<input name="video" type="url" maxlength="500" placeholder="${BuddyMedia.hint}"></label>`;
  const header = (title, copy) => `<header><h1>${title}</h1><p>${copy}</p></header>`;
  const video = (url, label) => BuddyMedia.markup(url, label);
  const outline = (label, attrs) => `<button type="button" class="outline" ${attrs}>${label}</button>`;

  function formAction(form, action) {
    form.onsubmit = async event => {
      event.preventDefault();
      if (!writable()) return;
      const button = form.querySelector('[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      try { await action(form); }
      catch { api.toast('Could not save. Check your connection or device storage and try again.'); }
      finally { button.disabled = false; }
    };
  }

  function community() {
    stopFeed();
    const h = api.escape;
    main().innerHTML = `<section class="buddy-screen">${header('Farm community', api.shared() ? 'Share farm updates and advice with market members.' : 'Practice sharing farm updates on this device.')}
      <div id="buddy-composer"></div><div id="buddy-posts" aria-label="Community updates">Loading updates…</div></section>`;
    const host = document.querySelector('#buddy-posts');
    const composer = document.querySelector('#buddy-composer');
    if (writable()) {
      composer.innerHTML = `<form class="buddy-panel buddy-form"><label>Farm update<textarea name="body" rows="3" maxlength="1000" required placeholder="What’s happening on your farm?"></textarea></label>
        ${linkField()}<button type="submit" class="fb-primary">Share update</button></form>`;
      formAction(composer.firstElementChild, async form => {
        const body = form.elements.body.value.trim();
        const url = form.elements.video.value.trim();
        if (!body) { api.toast('Write an update first.'); return; }
        if (url && !BuddyMedia.parse(url)) { api.toast(BuddyMedia.hint); return; }
        const post = {body, video:url, name:profileName()};
        if (api.shared()) await api.backend.publishCommunity(post);
        else write('posts', [{...post, id:crypto.randomUUID(), time:Date.now()}, ...read('posts', [])].slice(0,60));
        form.reset();
        if (!api.shared()) display(read('posts', []));
      });
    } else if (!api.observer()) composer.innerHTML = '<p>Sign in with your market account to share updates.</p>';
    function display(rows) {
      host.innerHTML = rows.length ? rows.map(post => `<article class="buddy-panel"><h2>${h(post.name)}</h2>
        <small>${post.time ? new Date(post.time).toLocaleDateString('en-PH') : ''}</small>
        <p>${h(post.body)}</p>${video(post.video)}${outline('Likes & comments', `data-buddy-discussion="${h(post.id)}"`)}</article>`).join('') : '<p class="buddy-panel">No farm updates yet.</p>';
      host.querySelectorAll('[data-buddy-discussion]').forEach(button => {
        button.onclick = () => discussion(rows.find(post => post.id === button.dataset.buddyDiscussion));
      });
    }
    if (!api.shared()) display(read('posts', []));
    else if (api.session().mode === 'online') feedStop = api.backend.watchCommunity(display, () => { host.textContent = 'Could not load community updates. Reopen Community to retry.'; });
    else host.textContent = 'Community updates will appear when the shared market connects.';
  }
  function discussion(post) {
    const h = api.escape;
    const key = 'discussion.' + post.id;
    const uid = api.shared() ? api.session().uid : 'device';
    api.modal('Likes &amp; comments', `<div class="buddy-panel"><p>${h(post.body)}</p><div data-buddy-reaction></div><div data-buddy-comments aria-live="polite">Loading…</div>
      ${writable() ? '<form class="buddy-form"><label>Comment<input name="body" maxlength="500" required></label><button type="submit" class="fb-primary">Comment</button></form>' : ''}</div>`);
    const root = modalRoot();
    const reaction = root.querySelector('[data-buddy-reaction]');
    const comments = root.querySelector('[data-buddy-comments]');
    const form = root.querySelector('form');
    function display(rows) {
      const likes = rows.filter(row => row.kind === 'like');
      const liked = likes.some(row => row.authorUid === uid);
      reaction.innerHTML = writable() ? outline((liked ? 'Unlike' : 'Like') + ' · ' + likes.length, `aria-pressed="${liked}"`) : likes.length + ' likes';
      if (writable()) reaction.firstElementChild.onclick = async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try { await act('like', '', !liked); }
        catch { api.toast('Could not update your like.'); }
        finally { button.disabled = false; }
      };
      comments.innerHTML = rows.filter(row => row.kind === 'comment').sort(byNewest).map(row =>
        `<div class="buddy-comment"><strong>${h(row.name)}</strong><p>${h(row.body)}</p></div>`).join('') || '<p>No comments yet.</p>';
    }
    async function act(kind, body, liked) {
      const note = {kind, body, name:profileName()};
      if (api.shared()) await api.backend.communityActivity(post.id, note, liked);
      else {
        const old = read(key, []);
        const rows = kind === 'like' ? old.filter(row => row.kind !== 'like') : old;
        if (kind !== 'like' || liked) rows.push({...note, authorUid:uid, time:Date.now()});
        write(key, rows);
        display(rows);
      }
    }
    if (form) formAction(form, async target => {
      const body = target.elements.body.value.trim();
      if (!body) return;
      await act('comment', body);
      target.reset();
    });
    if (api.shared()) dialogStop = api.backend.watchCommunityActivity(post.id, display, () => { comments.textContent = 'Could not load this discussion.'; });
    else display(read(key, []));
  }

  const memberRanks = [
    {name:'Harvest Leader', minReviews:10, minRating:4.5},
    {name:'Community Grower', minReviews:3, minRating:4},
    {name:'Seedling', minReviews:0, minRating:0}
  ];

  function rankMarkup(rows, showProgress = false) {
    const count = rows.length;
    const stars = rows.reduce((sum, row) => sum + row.stars, 0);
    const index = memberRanks.findIndex(rank => count >= rank.minReviews && stars >= rank.minRating * count);
    const rank = memberRanks[index];
    const next = memberRanks[index - 1];
    const average = count ? (Math.floor(stars * 100 / count) / 100).toFixed(2).replace(/0$/, '') : '';
    const reviews = count ? `${average} / 5 from ${count} rating${count === 1 ? '' : 's'}` : 'No ratings yet';
    const progress = next
      ? `${next.name} requires ${next.minReviews} ratings and an average of ${next.minRating.toFixed(1)} / 5.`
      : 'You’ve reached the highest rank.';
    return `<div class="buddy-member-rank"><strong>${rank.name}</strong><span>${reviews}</span>
      ${showProgress ? `<small>${progress} Buyers can rate you after an accepted deal.</small>` : ''}</div>`;
  }

  function reviews(item) {
    const h = api.escape;
    const shared = Boolean(item.ownerUid);
    const uid = shared ? api.session().uid : 'device';
    const key = 'reviews.' + item.person;
    const thread = api.threads().find(row => row.ownerUid === item.ownerUid && row.buyerUid === uid && row.deal?.status === 'accepted');
    const canRate = writable() && !api.isMine(item) && (shared ? thread && api.session().account?.isAnonymous === false : !api.shared());
    api.modal(item.role === 'Farmer' ? 'Farmer rank &amp; ratings' : 'Member rank &amp; ratings', `<div class="buddy-panel"><h3>${h(item.person)}</h3><div data-buddy-rating aria-live="polite">Loading ratings…</div>
      <small>${shared ? 'Buyers can rate a member after both parties agree to a deal. One review per account.' : 'Practice ratings are stored on this device.'}</small>
      ${canRate ? `<form class="buddy-form"><label>Your rating<select required name="stars">${[5,4,3,2,1].map(n => `<option value="${n}">${n} / 5</option>`).join('')}</select></label>
      <label>Review (optional)<textarea rows="2" maxlength="500" name="body"></textarea></label><button type="submit" class="fb-primary">Save rating</button></form>` : ''}
      <div data-buddy-reviews></div></div>`);
    const root = modalRoot();
    const form = root.querySelector('form');
    let populated = false;
    function display(rows) {
      root.querySelector('[data-buddy-rating]').innerHTML = rankMarkup(rows);
      root.querySelector('[data-buddy-reviews]').innerHTML = rows.slice().sort(byNewest).map(row =>
        `<div class="buddy-comment"><strong>${h(row.name)} · ${row.stars}/5</strong>${row.body ? `<p>${h(row.body)}</p>` : ''}</div>`).join('');
      if (form && !populated) {
        const previous = rows.find(row => row.id === uid);
        if (previous) { form.elements.stars.value = previous.stars; form.elements.body.value = previous.body; }
        populated = true;
      }
    }
    if (form) formAction(form, async target => {
      const rating = {stars:Number(target.elements.stars.value), body:target.elements.body.value.trim(), name:profileName()};
      if (shared) await api.backend.saveReview(item.ownerUid, thread.id, rating);
      else { const rows = [{...rating, id:uid, time:Date.now()}]; write(key, rows); display(rows); }
      api.toast('Rating saved.');
    });
    if (shared && api.session().mode !== 'online') {
      root.querySelector('[data-buddy-rating]').textContent = 'Connect to the shared market to view ratings.';
    } else if (shared) dialogStop = api.backend.watchReviews(item.ownerUid, display, () => {
      root.querySelector('[data-buddy-rating]').textContent = 'Could not load ratings.';
    });
    else display(api.shared() ? [] : read(key, []));
  }

  const basket = () => read('basket', {});
  const updateBasket = () => {
    document.querySelector('#basket-pill').textContent = 'Basket (' + Object.keys(basket()).length + ')';
  };
  function addToBasket(item) {
    if (api.observer()) return;
    if (api.shared() && !api.session().uid) { api.toast('Connect to the market to use your basket.'); return; }
    const items = basket();
    try {
      if (!Object.hasOwn(items,item.id)) write('basket', {...items, [item.id]:Math.min(1, Number.parseFloat(item.quantity) || 1)});
      updateBasket();
      api.toast('Added to your basket.');
    } catch { api.toast('Could not save your basket on this device.'); }
  }
  function openBasket() {
    const h = api.escape;
    const items = basket();
    const canMessage = (item, quantity) => item && !item.closed && !api.observer()
      && Number.isFinite(quantity) && quantity > 0 && quantity <= Number.parseFloat(item.quantity);
    api.modal('Retail basket', `<div class="buddy-panel"><p>Review quantities and send each seller a pickup request in chat.</p>
      ${Object.keys(items).length ? Object.entries(items).map(([id, value]) => {
        const item = api.listings().find(row => row.id === id);
        const ready = canMessage(item, value);
        const step = item?.unit === 'kg' ? '0.01' : '1';
        return `<div class="buddy-cart-row"><strong>${h(item?.title || 'Unavailable listing')}</strong>
          ${item && !item.closed ? `<p>${api.money(item.price)} / ${h(item.unit)} · ${h(item.quantity)} available</p>
          <label>Quantity<input aria-label="Quantity for ${h(item.title)}" data-basket-qty="${h(id)}" type="number" min="${step}" max="${Number.parseFloat(item.quantity)}" step="${step}" value="${h(value)}"></label>
          <p>Estimated total · <span data-basket-total>${api.money(item.price * value)}</span></p>` : ''}
          <div class="buddy-actions">${outline('Message seller', `data-basket-chat="${h(id)}" ${ready ? '' : 'hidden'}`)}${outline('Remove', `data-basket-remove="${h(id)}"`)}</div></div>`;
      }).join('') : '<p>Your basket is empty. Add something from Retail Place.</p>'}</div>`);
    const root = modalRoot();
    root.querySelectorAll('[data-basket-qty]').forEach(input => input.onchange = () => {
      if (!input.reportValidity() || !input.value) { input.value = items[input.dataset.basketQty]; return; }
      const id = input.dataset.basketQty;
      const quantity = Number(input.value);
      try { write('basket', {...items, [id]:quantity}); }
      catch {
        input.value = items[id];
        api.toast('Could not save your basket on this device.');
        return;
      }
      items[id] = quantity;
      const item = api.listings().find(row => row.id === id);
      const basketRow = input.closest('.buddy-cart-row');
      if (item) basketRow.querySelector('[data-basket-total]').textContent = api.money(item.price * quantity);
      basketRow.querySelector('[data-basket-chat]').hidden = !canMessage(item,quantity);
    });
    root.querySelectorAll('[data-basket-remove]').forEach(button => button.onclick = () => {
      delete items[button.dataset.basketRemove]; write('basket', items); updateBasket(); openBasket();
    });
    root.querySelectorAll('[data-basket-chat]').forEach(button => button.onclick = () => {
      const id = button.dataset.basketChat;
      const item = api.listings().find(row => row.id === id && !row.closed);
      if (!canMessage(item,items[id])) { openBasket(); return; }
      root.close();
      api.chat(item, `Kumusta! I’d like ${items[id]} × ${item.unit} of ${item.title}. Is it available for pickup?`);
    });
  }

  function guides() {
    const lessons = [
      ['sell','Post a listing','Tap Post and choose a listing type. Enter the price, stock, and pickup city. Review and publish.'],
      ['shop','Make a deal','Open a listing and message its owner. In Deal terms, send a quantity, total price, and pickup or delivery details. Both accounts see the agreed terms when the offer is accepted.'],
      ['share','Share a farm update','Open Community and write an update. You can include a YouTube, Vimeo, or direct video link. Tap Share update.']
    ];
    main().innerHTML = `<section class="buddy-screen">${header('How to use Agri Buddy','Follow the steps or play each GIF walkthrough.')}
      <div class="buddy-tutorials">${lessons.map(([id,title,copy]) =>
        `<article class="buddy-panel"><h2>${title}</h2><p>${copy}</p><details data-tutorial="${id}"><summary>Play GIF</summary></details></article>`).join('')}</div>
      <article class="buddy-panel"><h2>Member ranks</h2><p>Check your rank in Your account. Shared market ranks use ratings from buyers after an accepted deal. Seedling is the starting rank. Community Grower requires 3 ratings and an average of 4.0 or higher. Harvest Leader requires 10 ratings and an average of 4.5 or higher.</p></article>
      <article class="buddy-panel"><h2>Free market access</h2><p>Basic market features are free. Farmers can request access to the optional Farm Pro plan in Your account.</p></article>
      <button class="outline" data-act="film">Watch the market demo</button></section>`;
    main().querySelectorAll('[data-tutorial]').forEach(panel => panel.ontoggle = () => {
      panel.querySelector('img')?.remove();
      if (!panel.open) return;
      const img = document.createElement('img');
      img.src = 'assets/tutorial-' + panel.dataset.tutorial + '.gif';
      img.alt = panel.closest('article').querySelector('h2').textContent + ' walkthrough';
      panel.append(img);
    });
  }
  window.AgriBuddy = {
    init(options) {
      api = options;
      document.querySelector('#basket-pill').onclick = openBasket;
      modalRoot().addEventListener('close', () => { if (!modalRoot().open) stopDialog(); });
      updateBasket();
    },
    community, stopFeed, stopDialog, guides, reviews, rankMarkup, addToBasket, updateBasket, video
  };
})();

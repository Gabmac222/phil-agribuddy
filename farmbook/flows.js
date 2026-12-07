(() => {
  'use strict';

  let api;
  let dialog;
  const sessionData = new Map();
  const money = value => '₱' + Number(value).toLocaleString('en-PH', {maximumFractionDigits: 2});
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const symbols = {
    farmer: '<path d="M3 12h18M7 12l2-6 3 1 3-1 2 6M8 15a4 4 0 0 0 8 0"/>',
    truck: '<path d="M2 5h13v12H2zm13 4h4l3 4v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    buyer: '<path d="M4 9h16l-2 11H6L4 9Zm3 0 5-6 5 6M9 13v3m6-3v3"/>',
    seller: '<path d="M3 10l2-6h14l2 6M4 10v10h16V10M3 10c0 4 4 4 4 0 0 4 5 4 5 0 0 4 5 4 5 0 0 4 4 4 4 0M8 20v-5h5v5"/>',
    investor: '<path d="M3 19V5m0 14h18M6 15l5-5 3 2 6-7m-5 0h5v5"/>',
    crop: '<path d="M12 21V9m0 8c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-4c0-5 3-8 8-8 0 5-3 8-8 8Zm0-4c-3-3-3-5 0-8 3 3 3 5 0 8Z"/>',
    tractor: '<circle cx="7" cy="16" r="4"/><circle cx="18" cy="18" r="2.5"/><path d="M4 11V5h8l2 8h5v2m-8 3h4M3 5h10"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3m-2-3h9"/>',
    box: '<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10M7 5l9 4"/>',
    chat: '<path d="M20 11a8 8 0 0 1-8 8H9l-5 2 1-5a8 8 0 1 1 15-5Z"/><path d="M8 10h8m-8 4h5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    shield: '<path d="M12 2 20 5v6c0 5-4 8-8 11-4-3-8-6-8-11V5l8-3Z"/><path d="m8 11 3 3 5-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    livestock: '<path d="M4 10c1-4 4-6 8-6l3 1 4-2v5l2 2v5h-3l-1 4h-3l-1-2H9l-1 2H5l-1-6c-2 0-3-1-2-3m14-1h.01M9 7h3"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    send: '<path d="m3 11 18-8-7 18-3-8-8-2Zm8 2L21 3"/>',
    edit: '<path d="m4 16 11-11 4 4L8 20l-5 1 1-5Zm10-10 4 4"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    bulletin: '<path d="M4 4h16v16H4zM7 8h4v4H7zM14 8h3m-3 4h3M7 16h10"/>'
  };
  const icon = (name, size = 23) => `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${symbols[name] || symbols.crop}</svg>`;
  const roleInfo = {
    Farmer: ['farmer', 'Magbenta ng ani o maghanap ng puhunan.'],
    Transporter: ['truck', 'Offer hauling, plan pickup, or buy harvests from farmers.'],
    Observer: ['bulletin', 'Browse listings and learn without posting or chatting.'],
    Buyer: ['buyer', 'Bumili ng ani diretso sa magsasaka.'],
    Investor: ['investor', 'Maghanap ng farm na puwedeng pondohan.'],
    Seller: ['seller', 'Magbenta ng inputs o magpaupa ng makina.']
  };

  function read(key, fallback) {
    if (sessionData.has(key)) return sessionData.get(key);
    try {
      const value = localStorage.getItem('farmbook.flows.' + key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return sessionData.get(key) ?? fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem('farmbook.flows.' + key, JSON.stringify(value));
      sessionData.delete(key);
      return true;
    } catch {
      sessionData.set(key, value);
      return false;
    }
  }
  function roleStorageKey(type) {
    const scope = api.localScope();
    const base = type + '.' + api.role();
    return scope ? base + '.' + scope : base;
  }
  function closeDialog() {
    if (dialog?.open) dialog.close();
  }
  function openDialog(title, content, className = '', onClose) {
    if (dialog?.open) dialog.close();
    const focusTarget = document.activeElement;
    const element = document.createElement('dialog');
    dialog = element;
    element.className = 'fb-dialog ' + className;
    element.setAttribute('aria-labelledby', 'fb-dialog-title');
    element.innerHTML = `<div class="fb-dialog-top"><h2 id="fb-dialog-title">${escape(title)}</h2><button class="fb-icon-btn fb-close" type="button" aria-label="Close dialog">${icon('close')}</button></div>${content}`;
    const callback = onClose;
    element.addEventListener('close', () => {
      element.remove();
      if (element === dialog) {
        dialog = null;
        document.body.classList.remove('fb-modal-open');
        if (focusTarget?.isConnected) focusTarget.focus({preventScroll: true});
      }
      callback?.();
    });
    element.querySelector('.fb-close').addEventListener('click', () => element.close());
    element.addEventListener('click', event => {
      if (event.target !== element) return;
      const rect = element.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) element.close();
    });
    document.body.append(element);
    document.body.classList.add('fb-modal-open');
    element.showModal();
    return element;
  }
  function openFeatureFilm(playOnOpen, returnTo) {
    window.FarmbookFilm.open(openDialog,playOnOpen,returnTo);
  }
  function openAbout(returnTo) {
    openDialog('About Agri Buddy', '<div class="fb-credits"><section><h3>App owners</h3><ol><li>ENGR. SEAN GABRIEL A. MACAPAGAL</li><li>MR. JOHN VINCENT A. MISA</li><li>MR. ARVIN LOUISE C. BIASBAS</li></ol></section><section><h3>Developed by</h3><ul><li>JOHN VINCENT MISA</li><li>ARVIN LOUISE BIASBAS</li></ul></section></div>', '', returnTo);
  }
  function openRoles() {
    const buttons = Object.entries(roleInfo).map(([name, [symbol, description]]) => `<button class="fb-choice" type="button" data-role="${name}" aria-pressed="${api.role() === name}"><span class="fb-tile">${icon(symbol, 27)}</span><span><strong>${name === 'Observer' ? 'Observer / Student' : name === 'Transporter' ? 'Logistics / Transporter' : name}</strong><small>${description}</small></span><span class="fb-choice-marker">${api.role() === name ? icon('check', 19) : ''}</span></button>`).join('');
    const signedIn = api.session().account?.isAnonymous === false;
    const accounts = signedIn
      ? '<button type="button" class="fb-secondary" data-account="account">My account</button>'
      : '<button type="button" class="fb-primary" data-account="register">Create account</button><button type="button" class="fb-secondary" data-account="signin">Sign in</button>';
    const el = openDialog('Choose your role', `<p class="fb-dialog-lead">Ano ang gusto mong gawin sa Agri Buddy?</p><div class="fb-role-options">${buttons}</div><div class="fb-account-links">${accounts}</div><button class="fb-settings-link" type="button" data-role-film>Watch the app demo</button> <button class="fb-settings-link" type="button" data-mine>My listings</button> <button class="fb-settings-link" type="button" data-settings>Profile &amp; market connection · ${escape(api.stateLabel())}</button> <button class="fb-settings-link" type="button" data-about-farmbook>About Agri Buddy</button>`);
    el.querySelectorAll('[data-account]').forEach(button => button.onclick = () => {
      el.close();
      api.openAccount(button.dataset.account);
    });
    el.querySelector('[data-about-farmbook]').onclick = () => openAbout(openRoles);
    el.querySelector('[data-role-film]').onclick = () => openFeatureFilm(true,openRoles);
    el.querySelector('[data-settings]').onclick = openSettings;
    el.querySelector('[data-mine]').onclick = () => { el.close(); api.myListings(); };
    el.querySelectorAll('[data-role]').forEach(button => button.onclick = () => {
      el.close();
      api.setRole(button.dataset.role);
    });
  }
  function openSettings() {
    const p = api.profile();
    const options = [['device','This device only'],['emulator','Local Firebase test market']];
    if (api.backend?.cloudConfigured()) options.unshift(['cloud','Shared Agri Buddy market']);
    const el = openDialog('Profile & market connection', `<form class="fb-form fb-settings">
      <label>Market<select name="connection">${options.map(([value,label])=>`<option value="${value}" ${value===api.connection?'selected':''}>${label}</option>`).join('')}</select></label>
      <label>Market display name<input name="name" required maxlength="48" value="${escape(p.name)}"></label>
      <label>Municipality or city<input name="place" required maxlength="48" value="${escape(p.place)}"></label>
      <p data-status class="fb-muted"></p>
      <div class="fb-actions"><button type="button" data-retry class="fb-secondary">Reconnect</button><button class="fb-primary" type="submit">Save settings</button></div></form>`);
    const form = el.querySelector('form');
    function describe() {
      const notes = {device:'Posts and practice chats stay on this device.', cloud:'Other members see your name and municipality on new listings. Sign in to your registered account on another device to find your listings and private chats.', emulator:'For development, start the local Firebase emulators. On Android, connect by USB with adb reverse.'};
      const switching = form.elements.connection.value !== api.connection;
      for (const field of [form.elements.name,form.elements.place]) {
        field.disabled = switching;
        field.closest('label').hidden = switching;
      }
      form.querySelector('[type="submit"]').textContent = switching ? 'Switch market' : 'Save settings';
      el.querySelector('[data-status]').textContent=notes[form.elements.connection.value]+(switching ? ' Each market uses its own profile.' : '');
      el.querySelector('[data-retry]').hidden = switching || api.connection === 'device';
    }
    describe();
    form.elements.connection.onchange=describe;
    el.querySelector('[data-retry]').onclick=()=>location.reload();
    form.onsubmit=async event=>{
      event.preventDefault();
      const connection = form.elements.connection.value;
      if (connection !== api.connection) {
        api.changeConnection(connection);
        return;
      }
      const name=form.elements.name.value.trim(), place=form.elements.place.value.trim();
      if (!name || !place) return;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        if (name !== p.name || place !== p.place) await api.updateProfile(name,place);
        el.close();
        api.toast('Profile saved');
      } catch {
        el.querySelector('[data-status]').textContent='Could not save your profile. Check the connection and retry.';
      } finally { submit.disabled = false; }
    };
  }
  const presets = {
    cropSale: {label:'Sell my harvest', hint:'Magbenta ng ani', symbol:'crop', kind:'Selling', category:'Crops', title:'Bigas', price:50, unit:'kg', qty:'100 kg'},
    retailSale: {label:'Post retail item', hint:'Magbenta ng tingi mula sa iyong tindahan o bukid.', symbol:'box', kind:'Selling', category:'Crops', title:'', price:'', unit:'kg', qty:''},
    hauling: {label:'Offer hauling', hint:'List your route and vehicle capacity.', symbol:'truck', kind:'Selling', category:'Logistics', title:'', price:'', unit:'trip', qty:''},
    needHauling: {label:'Request hauling', hint:'Find a transporter for your harvest.', symbol:'truck', kind:'Looking for', category:'Logistics', title:'', price:'', unit:'trip', qty:''},
    cropBuy: {label:'Post a buying request', hint:'I-post ang kailangan mong ani at budget.', symbol:'buyer', kind:'Buying', category:'Crops', title:'', price:'', unit:'kg', qty:''},
    rent: {label:'Find a tractor', hint:'Maghanap ng marerentahan', symbol:'tractor', kind:'Looking for', category:'Equipment', title:'Tractor rental', price:8000, unit:'day', qty:'1 day'},
    borrow: {label:'Request a farm loan', hint:'Maghanap ng puhunan', symbol:'coin', kind:'Looking for', category:'Capital', title:'Ube farm loan', price:50000, unit:'loan', qty:'1 loan'},
    lend: {label:'Offer farm funding', hint:'Maglatag ng halaga, interes at termino.', symbol:'investor', kind:'Funding', category:'Capital', title:'Farm financing', price:50000, unit:'loan', qty:'1 loan'},
    inputs: {label:'Sell farm supplies', hint:'Magbenta ng farm inputs', symbol:'box', kind:'Selling', category:'Inputs', title:'Organic fertilizer', price:900, unit:'sack', qty:'10 sacks'},
    needInputs: {label:'Request farm supplies', hint:'Maghanap ng binhi, pataba o iba pang inputs.', symbol:'box', kind:'Looking for', category:'Inputs', title:'Organic fertilizer', price:650, unit:'sack', qty:'4 sacks'},
    rentOut: {label:'Rent out equipment', hint:'Magpaupa ng makina', symbol:'tractor', kind:'For rent', category:'Equipment', title:'Tractor rental', price:8000, unit:'day', qty:'1 tractor'},
    hogs: {label:'Sell livestock', hint:'Magbenta ng alagang hayop', symbol:'livestock', kind:'Selling', category:'Livestock', title:'Baboy', price:180, unit:'kg', qty:'3 heads'}
  };
  const intents = {Farmer:['needHauling','cropSale','retailSale','needInputs','rent','borrow','hogs'], Transporter:['hauling','cropBuy'], Buyer:['cropBuy','rent'], Investor:['lend','cropBuy'], Seller:['inputs','retailSale','rentOut','cropSale','hogs']};
  const {people: profiles} = window.FarmbookData;
  function makeDraft(key) {
    const p = presets[key];
    return {key, title:p.title, price:String(p.price), unit:p.unit, qty:p.qty, detail:p.detail || '', place:key === 'cropBuy' ? '' : api.profile().place, step:2};
  }
  function startPost(intent) {
    const storageKey = roleStorageKey('draft');
    const saved = read(storageKey, null);
    if (!saved || saved.step === 1) {
      if (intents[api.role()]?.includes(intent)) write(storageKey, makeDraft(intent));
    } else if (saved.key !== intent) {
      api.toast('Your saved draft is open. Use Back to choose another post.');
    }
    api.go('post');
  }
  const cropUnits = {kg:'kg', kilo:'kg', kilos:'kg', kilogram:'kg', kilograms:'kg', sack:'sack', sacks:'sack', sako:'sack', jar:'jar', jars:'jar', bundle:'bundle', bundles:'bundle', tali:'bundle', piece:'piece', pieces:'piece', piraso:'piece'};
  function parseRequest(text) {
    const crop = window.FarmbookCrops?.match(text);
    const fields = {};
    if (crop) fields.title = crop.name;
    const number = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
    const unit = '(' + Object.keys(cropUnits).sort((a,b)=>b.length-a.length).join('|') + ')\\b';
    const boundary = '(?:^|[\\s;:(]|,\\s+)';
    const ratePattern = new RegExp(boundary+'(?:₱\\s*|PHP\\s*|P\\s*)?'+number+'\\s*(?:pesos?\\s*)?(?:per\\s+|kada\\s+|bawat\\s+|/\\s*)'+unit,'gi');
    const rates = Array.from(text.matchAll(ratePattern));
    if (rates.length === 1) {
      fields.price = rates[0][1].replaceAll(',','');
      fields.unit = cropUnits[rates[0][2].toLowerCase()];
    }
    // Remove the unit price before interpreting a separate quantity.
    const remaining = text.replace(ratePattern,' ');
    const quantities = Array.from(remaining.matchAll(new RegExp(boundary+number+'\\s*'+unit,'gi')));
    if (quantities.length === 1) fields.qty = quantities[0][1].replaceAll(',','') + ' ' + cropUnits[quantities[0][2].toLowerCase()];
    const place = text.match(/\b(?:pick\s?up|collection)\s+(?:(?:sa|in|at)\s+)?([\p{L}][\p{L} .'-]{0,47})\s*$/iu);
    if (place) fields.place = place[1].trim().replace(/[.]$/,'');
    return fields;
  }
  function fundingDetail(draft) {
    if (draft.key !== 'lend' || !draft.months || !draft.rate) return draft.detail;
    const months = Number(draft.months);
    return [Number(draft.rate) + '% total interest for the full ' + months + '-month term.', draft.detail].filter(Boolean).join(' ');
  }
  function quickFillForm() {
    return `<form class="fb-form fb-quick-form" id="fb-quick-form">
      <label>Quick fill in Taglish <span>(optional)</span>
        <input name="request" maxlength="180" placeholder="Need bigas 100 kg, 60 per kilo, pickup sa QC" autocomplete="off">
      </label>
      <div class="fb-quick-footer"><small>Works on this device. Check the fields below before posting.</small><button class="fb-secondary" type="submit">Fill in request</button></div>
      <p role="status" class="fb-quick-status"></p></form>`;
  }
  function photoFields(photo) {
    return `<fieldset class="fb-photo"><legend>Listing photo <span>(optional)</span></legend>
      <p id="fb-photo-hint">Choose one JPEG, PNG or WebP. We’ll share a small copy with your listing.</p>
      <img class="fb-photo-preview" alt="Selected listing photo" ${photo ? 'src="' + photo + '"' : 'hidden'}>
      <div class="fb-photo-controls"><label class="fb-photo-pick"><span data-photo-label>${photo ? 'Replace photo' : 'Add photo'}</span>
      <input id="fb-photo-file" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="fb-photo-hint"></label>
      <button type="button" class="fb-secondary" data-remove-photo ${photo ? '' : 'hidden'}>Remove photo</button></div>
      <p class="fb-photo-status" role="status"></p></fieldset>`;
  }

  function connectPhotoPicker(form, draft, storageKey) {
    const input = form.querySelector('#fb-photo-file');
    const label = form.querySelector('[data-photo-label]');
    const remove = form.querySelector('[data-remove-photo]');
    const status = form.querySelector('.fb-photo-status');
    const preview = form.querySelector('.fb-photo-preview');
    const review = form.querySelector('button[type="submit"]');
    let generation = 0;
    function setPhoto(url) {
      if (url) {
        draft.photoDataUrl = url;
        preview.src = url;
      } else {
        delete draft.photoDataUrl;
        preview.removeAttribute('src');
      }
      preview.hidden = remove.hidden = !url;
      label.textContent = url ? 'Replace photo' : 'Add photo';
      const saved = write(storageKey, draft);
      status.textContent = saved ? (url ? 'Photo ready.' : 'Photo removed.') :
        'Device storage is full or unavailable. Keep this page open until you post.';
    }
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = '';
      const attempt = ++generation;
      const current = () => generation === attempt && form.isConnected && roleStorageKey('draft') === storageKey;
      review.disabled = true;
      status.textContent = 'Preparing photo…';
      try {
        const url = await window.FarmbookListingPhotos.prepare(file);
        if (current()) setPhoto(url);
      } catch (error) {
        if (current()) status.textContent = (error.message || 'Choose another photo.') +
          (draft.photoDataUrl ? ' Your previous photo is still selected.' : '');
      } finally {
        if (current()) review.disabled = false;
      }
    };
    remove.onclick = () => {
      generation++;
      review.disabled = false;
      setPhoto('');
      input.focus();
    };
  }

  function renderPost(container, moveFocus = false) {
    const storageKey = roleStorageKey('draft');
    const draft = read(storageKey, null);
    const step = draft?.step || 1;
    const p = draft ? presets[draft.key] : null;
    const categoryOptions = intents[api.role()] || intents.Farmer;
    const choices = categoryOptions.map(key => {
      const option = presets[key];
      return `<button type="button" class="fb-choice" data-intent="${key}"><span class="fb-tile">${icon(option.symbol, 27)}</span><span><strong>${option.label}</strong><small>${option.hint}</small></span><span class="fb-choice-end">${icon('chevron',18)}</span></button>`;
    }).join('');
    const isRetail = draft?.key === 'retailSale';
    const isLogistics = p?.category === 'Logistics';
    const units = isLogistics ? ['trip','kg','day'] : isRetail ? ['kg','jar','piece','bundle','sack'] : ['kg','day','loan','sack','piece','head','jar','bundle','lot'];
    const isBuyer = draft?.key === 'cropBuy';
    const isFunding = draft?.key === 'lend';
    const isCapital = p?.category === 'Capital';
    const isDemand = isBuyer || p?.kind === 'Looking for';
    const priceLabel = isRetail ? 'Retail price' : isCapital ? (isFunding ? 'Funding offered' : 'Funding needed') : (isDemand ? 'Maximum budget' : 'Asking price');
    const qtyLabel = isRetail ? 'Stock available' : isDemand ? 'Quantity needed' : 'Quantity available';
    const placeLabel = isBuyer || isLogistics ? 'Pickup municipality or city' : 'Municipality or city';
    const detail = draft && fundingDetail(draft);
    const photo = window.FarmbookListingPhotos.isValid(draft?.photoDataUrl) ? draft.photoDataUrl : '';
    const form = draft && `${isBuyer ? quickFillForm() : ''}<form class="fb-form" id="fb-post-form">
      <label>${isRetail ? 'Retail item' : isBuyer ? 'Crop needed' : 'Item or request'}<input required maxlength="65" name="title" value="${escape(draft.title)}" placeholder="${isRetail ? 'Ube jam' : isBuyer ? 'Bigas' : ''}" autocomplete="off"></label>
      <div class="fb-pair"><label>${priceLabel} (₱)<input name="price" type="number" min="0.01" max="9999999999" step="0.01" inputmode="decimal" required value="${escape(draft.price)}" placeholder="${isBuyer ? '60' : ''}"></label>
      <label>Per unit${isCapital ? '<input name="unit" readonly value="loan">' : `<select name="unit">${units.map(unit => `<option ${unit === draft.unit ? 'selected' : ''}>${unit}</option>`).join('')}</select>`}</label></div>
      ${isFunding ? `<div class="fb-pair"><label>Total interest for the whole term (%)<input type="number" name="rate" min="0" step="0.01" inputmode="decimal" placeholder="e.g. 6" required value="${escape(draft.rate)}"></label><label>Repayment term (months)<input type="number" name="months" min="1" step="1" inputmode="numeric" placeholder="e.g. 5" required value="${escape(draft.months)}"></label></div>` : ''}
      <div class="${isCapital ? '' : 'fb-pair'}">${isCapital ? '' : `<label>${qtyLabel}<input required name="qty" ${isRetail ? 'type="number" min="0.01" max="999999999" step="0.01" inputmode="decimal" placeholder="12"' : 'maxlength="32" placeholder="100 kg"'} value="${escape(draft.qty)}"></label>`}
      <label>${placeLabel}<input required maxlength="48" name="place" value="${escape(draft.place)}" placeholder="Quezon City"></label></div>
      ${isRetail ? `<label>Shop or stall name<input required name="shop" maxlength="60" value="${escape(draft.shop)}" placeholder="Name on your stall"></label><label>Public pickup point<input required name="pickup" maxlength="100" value="${escape(draft.pickup)}" placeholder="Market, stall number or landmark"></label>` : ''}
      <label>Additional details <span>(optional)</span><textarea name="detail" rows="2" maxlength="${isFunding ? '220' : '300'}" placeholder="${isCapital ? 'Farm purpose, repayment schedule, or fees' : p.category === 'Crops' && !isRetail ? 'Variety, grade, moisture or pickup details' : 'Pickup dates or other details'}">${escape(draft.detail)}</textarea></label>
      ${isLogistics ? `<label>Delivery destination<input required name="destination" maxlength="48" value="${escape(draft.destination)}"></label>` : ''}
      <label>Video link <span>(optional)</span><input type="url" name="video" maxlength="500" value="${escape(draft.video)}" placeholder="${BuddyMedia.hint}"></label>
      ${photoFields(photo)}
      <div class="fb-actions"><button class="fb-secondary" type="button" data-back>Back</button><button class="fb-primary" type="submit">Review post</button></div></form>`;
    const quantity = isRetail ? Number(draft.qty).toLocaleString('en-PH',{maximumFractionDigits:2})+' '+draft.unit+(Number(draft.qty)!==1 && draft.unit!=='kg' ? 's' : '') :
      isFunding && draft.months ? draft.months + (draft.months === '1' ? ' month' : ' months') : draft?.qty;
    const review = draft && `<article class="fb-review"><span class="fb-tag">${isRetail ? 'Retail Place' : p.kind}</span><h3>${escape(draft.title)}</h3>${photo ? `<img class="fb-photo-preview" alt="Photo for ${escape(draft.title)}" src="${photo}">` : ''}<span class="fb-muted">${priceLabel}</span><strong class="fb-big-price">${money(draft.price)}<small> / ${escape(draft.unit)}</small></strong>${draft.key === 'borrow' ? '' : `<div class="fb-review-line"><span>${isFunding ? 'Repayment term' : qtyLabel}</span><strong>${escape(quantity)}</strong></div>`}<div class="fb-review-line"><span>${placeLabel}</span><strong>${escape(draft.place)}</strong></div>${isRetail ? `<div class="fb-review-line"><span>Shop or stall</span><strong>${escape(draft.shop)}</strong></div><div class="fb-review-line"><span>Pickup point</span><strong>${escape(draft.pickup)}</strong></div>` : ''}${detail ? `<p>${escape(detail)}</p>` : ''}${draft.destination ? `<p>Destination · ${escape(draft.destination)}</p>` : ''}${BuddyMedia.markup(draft.video)}</article>
      <div class="fb-actions"><button type="button" class="fb-secondary" data-back>${icon('edit',17)} Edit</button><button type="button" class="fb-primary" data-publish>${isRetail ? 'Post to Retail Place' : 'Post to market'}</button></div>`;
    container.innerHTML = `<section class="fb-screen"><header class="fb-page-head"><h1>Post to the market</h1><p>Benta o hanap? Let the community know.</p></header><div class="fb-panel fb-composer"><ol class="fb-steps" aria-label="Post progress">${['Choose','Details','Review'].map((s,i) => `<li class="${i+1 <= step ? 'fb-step-on' : ''}" ${i+1 === step ? 'aria-current="step"' : ''}><span>${i+1 < step ? icon('check',15) : i+1}</span>${s}</li>`).join('')}</ol><h2 tabindex="-1">${['What would you like to post?','Add your listing details','Ready to post?'][step-1]}</h2>${step === 3 ? `<p class="fb-publish-as">Posting as <b>${escape(api.profile().name)}</b> · ${escape(api.stateLabel())}</p>` : ''}${step === 1 ? `<div class="fb-choices">${choices}</div>` : step === 2 ? form : review}</div></section>`;
    const redraw = next => { write(storageKey, next); renderPost(container, true); };
    container.querySelectorAll('[data-intent]').forEach(button => button.onclick = () => redraw(makeDraft(button.dataset.intent)));
    const back = container.querySelector('[data-back]');
    if (back) back.onclick = () => redraw(step === 2 ? {...draft, step:1} : {...draft, step:2});
    const formEl = container.querySelector('#fb-post-form');
    if (formEl) {
      connectPhotoPicker(formEl, draft, storageKey);
      if (isRetail) {
        const unit = formEl.elements.unit, stock = formEl.elements.qty;
        const setStockStep = () => {
          stock.step = unit.value === 'kg' ? '0.01' : '1';
          stock.min = stock.step;
          stock.inputMode = unit.value === 'kg' ? 'decimal' : 'numeric';
        };
        setStockStep();
        unit.addEventListener('change',setStockStep);
      }
      const quick = container.querySelector('#fb-quick-form');
      if (quick) quick.onsubmit = event => {
        event.preventDefault();
        const fields = parseRequest(quick.elements.request.value);
        for (const [key,previous] of Object.entries(draft.filled || {})) {
          if (!(key in fields) && formEl.elements[key].value === previous) {
            formEl.elements[key].value = key === 'unit' ? 'kg' : '';
          }
        }
        for (const [key,value] of Object.entries(fields)) {
          formEl.elements[key].value = value;
          formEl.elements[key].setCustomValidity('');
        }
        Object.assign(draft, Object.fromEntries(new FormData(formEl)), {filled:fields});
        write(storageKey, draft);
        quick.querySelector('[role="status"]').textContent = Object.keys(fields).length
          ? 'Draft filled. Check the crop, budget, quantity and pickup location below.'
          : 'Enter the details below, or try “need bigas 60 per kilo”.';
      };
      formEl.addEventListener('input', event => {
        event.target.setCustomValidity('');
        Object.assign(draft, Object.fromEntries(new FormData(formEl)));
        write(storageKey, draft);
      });
      formEl.onsubmit = event => {
        event.preventDefault();
        if (formEl.querySelector('button[type="submit"]').disabled) return;
        for (const field of formEl.querySelectorAll('input[required]')) {
          if (!field.value.trim()) { field.setCustomValidity('Please fill in this field.'); field.reportValidity(); return; }
        }
        const values = Object.fromEntries([...new FormData(formEl)].map(([k,v]) => [k,v.trim()]));
        if (values.video && !BuddyMedia.parse(values.video)) {
          formEl.elements.video.setCustomValidity(BuddyMedia.hint);
          formEl.elements.video.reportValidity();
          return;
        }
        redraw({...draft, ...values, step:3});
      };
    }
    const publish = container.querySelector('[data-publish]');
    if (publish) publish.onclick = async () => {
      if (publish.disabled) return;
      publish.disabled = back.disabled = true;
      const picture = window.FarmbookData.listings.find(item => item.title.toLowerCase() === draft.title.toLowerCase())?.image || '';
      draft.id ||= 'post-' + (crypto.randomUUID?.() || Date.now());
      write(storageKey, draft);
      const item = {id:draft.id, role:api.role(), kind:p.kind, category:p.category, title:draft.title, price:Number(draft.price), unit:draft.unit, quantity, person:api.profile().name, place:draft.place, image:picture, detail};
      if (draft.video) item.video = draft.video;
      if (isLogistics) item.destination = draft.destination;
      if (isRetail) item.retail = {shop:draft.shop, pickup:draft.pickup};
      publish.textContent='Posting…';
      try {
        await api.addListing(item, photo || undefined);
      } catch (error) {
        publish.disabled=back.disabled=false; publish.textContent='Try posting again';
        api.toast(error?.code === 'storage-full' && photo
          ? 'Device storage is full. Tap Edit to remove or replace the photo, then post again.'
          : 'Your draft is ready to retry. Check your market connection.');
        return;
      }
      write(storageKey, null);
      if (storageKey !== roleStorageKey('draft')) return;
      api.go(isRetail ? 'retail' : 'market');
      api.toast('Na-post na! Your listing is in the market.');
    };
    if (moveFocus) container.querySelector('h2').focus({preventScroll:true});
  }

  const shortTime = date => new Date(date).toLocaleTimeString('en-PH', {hour:'numeric',minute:'2-digit'});
  const initials = name => String(name).trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase();
  const chatKey = () => roleStorageKey('chats');
  function counterparty(item) {
    if (api.isShared() || item.person !== profiles[api.role()].name) return {name:item.person, place:item.place};
    const otherRole = item.category === 'Capital' ? (api.role() === 'Investor' ? 'Farmer' : 'Investor') :
      item.kind === 'Looking for' ? 'Seller' : (['Buyer','Transporter'].includes(api.role()) ? 'Farmer' : 'Buyer');
    return {name:profiles[otherRole].name, place:profiles[otherRole].place};
  }
  function makeThread(item) {
    const person = counterparty(item);
    let greeting = 'Kumusta po! Ano ang gusto ninyong malaman tungkol sa listing?';
    if (person.name !== item.person) greeting = 'Kumusta! Nakita ko po ang listing ninyo. Puwede nating pag-usapan?';
    else if (item.kind === 'Buying') greeting = 'Kumusta! May supply po ba kayo? Sabihin ninyo ang available na quantity.';
    else if (item.category === 'Capital') greeting = 'Kumusta po! Puwede nating pag-usapan ang halaga at terms ng puhunan.';
    return {id:item.id, name:person.name, place:person.place, listing:item, messages:[{side:'them', text:greeting, time:Date.now()}]};
  }
  function threads() {
    const saved = read(chatKey(), null);
    if (Array.isArray(saved)) return saved;
    const all = api.listings().filter(item=>!item.ownerUid);
    const preferred = {Farmer:'Buying',Transporter:'Selling',Buyer:'Selling',Investor:'Looking for',Seller:'Looking for'}[api.role()];
    const candidate = all.find(i => i.person !== profiles[api.role()].name && i.kind === preferred &&
      (api.role() !== 'Investor' || i.category === 'Capital') && (api.role() !== 'Seller' || i.category === 'Equipment')) ||
      all.find(i => i.person !== profiles[api.role()].name);
    const initial = candidate ? [makeThread(candidate)] : [];
    write(chatKey(), initial);
    return initial;
  }
  function saveThread(thread) {
    const all = threads().filter(t => t.id !== thread.id);
    write(chatKey(), [thread,...all]);
  }
  function renderChat(container) {
    if (api.isShared()) {
      const rows = api.sharedThreads().slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
      const state=api.session();
      const intro=state.mode==='online'?'Your private conversations about shared listings.':api.stateLabel();
      container.innerHTML=`<section class="fb-screen" data-fb-inbox><header class="fb-page-head"><h1>Tawaran</h1><p>${escape(intro)}</p></header><div class="fb-panel fb-inbox"><div class="fb-inbox-head"><h2>Conversations</h2><span class="fb-count">${rows.length}</span></div>${rows.map((row,i)=>{
        const name = row.ownerUid===state.uid ? row.buyerName : row.ownerName;
        return `<button class="fb-thread" type="button" data-live-thread="${i}"><span class="fb-avatar">${escape(initials(name))}</span><span class="fb-thread-info"><strong>${escape(name)}</strong><b>${escape(row.title)}</b></span>${icon('chevron',18)}</button>`;
      }).join('') || '<p>No shared conversations yet. Open a member’s listing to start a chat.</p>'}<button class="fb-secondary" data-market>Browse market</button></div></section>`;
      container.querySelector('[data-market]').onclick=()=>api.go('market');
      container.querySelectorAll('[data-live-thread]').forEach(btn=>btn.onclick=()=>{
        const thread=rows[Number(btn.dataset.liveThread)];
        const listing=api.listings().find(item=>item.id===thread.listingId);
        openConversation(listing || {title:thread.title,person:thread.ownerName,category:'Crops'},thread);
      });
      return;
    }
    const chats = threads();
    container.innerHTML = `<section class="fb-screen" data-fb-inbox><header class="fb-page-head"><h1>Tawaran</h1><p>Your market conversations as ${escape(profiles[api.role()].name)}.</p></header><div class="fb-panel fb-inbox"><div class="fb-inbox-head"><h2>Conversations</h2><span class="fb-count">${chats.length}</span></div>${chats.length ? chats.map((t,index) => {
      const recent = t.messages[t.messages.length-1];
      return `<button class="fb-thread" type="button" data-thread="${index}"><span class="fb-avatar">${escape(initials(t.name))}</span><span class="fb-thread-info"><strong>${escape(t.name)}</strong><b>${escape(t.listing.title)}</b><small>${recent.side === 'me' ? 'You · ' : ''}${escape(recent.text)}</small></span><span class="fb-thread-time">${escape(shortTime(recent.time))}</span></button>`;
    }).join('') : '<p>No conversations yet. Choose a listing to start chatting.</p>'}<button type="button" class="fb-secondary" data-market>Browse market</button></div></section>`;
    container.querySelector('[data-market]').onclick = () => api.go('market');
    container.querySelectorAll('[data-thread]').forEach(button => button.onclick = () => openChat(chats[Number(button.dataset.thread)].listing));
  }
  function replyTo(message, item) {
    if (message === 'Deal') return 'Salamat po! Kumpirmahin natin ang mga detalye dito.';
    if (message === 'May supply ako') return 'Ilang unit po ang available, at kailan puwedeng kunin?';
    if (message === 'Pwede bawasan?') return 'Magkano po ang gusto ninyong ialok?';
    if (message === 'Schedule Pickup') return 'Anong araw at oras po ang gusto ninyo para sa pickup?';
    if (message === 'Discuss terms') return 'Ilang buwan po ang kailangan ninyo para sa hulog?';
    if (message.startsWith('Offer ₱')) return 'Salamat sa offer. Pag-usapan natin ang halaga at quantity.';
    return item.category === 'Capital' ? 'Salamat po sa mensahe. Aling loan terms ang gusto ninyong pag-usapan?' : 'Salamat po sa mensahe. Puwede nating pag-usapan ang presyo at dami.';
  }
  function listedTotal(item) {
    if (item.retail || item.category === 'Capital' || !Number.isFinite(item.price) || item.price <= 0) return null;
    const match = String(item.quantity || '').trim().match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(kg|day|sack|piece|head|jar|bundle|lot)s?$/i);
    if (!match || match[2].toLowerCase() !== item.unit) return null;
    const centavos = Math.round(Number(match[1].replaceAll(',', '')) * item.price * 100);
    return centavos > 0 && Number.isSafeInteger(centavos) ? centavos / 100 : null;
  }
  function openTradeGuide(item, ownListing) {
    const guide = window.FarmbookTradeGuide;
    guide?.refresh();
    const role = api.role();
    const scope = api.localScope();
    const result = guide?.forListing(role, item);
    const questions = result?.questions?.slice(0, 2) || [];
    const total = listedTotal(item);
    const price = money(item.price) + ' / ' + item.unit;
    const capital = item.category === 'Capital';
    const demos = !item.ownerUid && read(chatKey(), []);
    const existingDemo = Array.isArray(demos) && demos.find(t => t.id === item.id);
    const demoAuthor = !item.ownerUid && (existingDemo?.name || counterparty(item).name) !== item.person;
    const canAsk = !ownListing && !demoAuthor && !item.closed;
    const source = result?.source === 'model' ? 'AI-selected questions' : 'Suggested questions';
    const questionButtons = questions.map((question, index) => `<button class="fb-guide-question" type="button" data-guide-question="${index}"><span>${escape(question)}</span>${icon('chevron',18)}</button>`).join('');
    const facts = `<div class="fb-guide-listing"><p>${escape(item.kind)} · ${escape(item.place)}</p><h3>${escape(item.title)}</h3><p>${escape(item.person)}</p></div>
      <dl class="fb-guide-facts"><div><dt>${capital ? 'Posted amount' : item.kind === 'Buying' ? 'Budget per unit' : 'Posted price'}</dt><dd>${capital ? money(item.price) : escape(price)}</dd></div>
      <div><dt>${item.retail ? 'Stock available' : capital ? 'Listed quantity / term' : 'Listed quantity'}</dt><dd>${escape(item.quantity)}</dd></div></dl>
      ${total === null ? '' : `<div class="fb-guide-total"><span>At the posted rate</span><strong>${money(total)}</strong><small>${escape(item.quantity)} × ${escape(price)}</small></div>`}
      ${item.retail ? `<p class="fb-guide-note"><b>${escape(item.retail.shop)}</b> · Pickup · ${escape(item.retail.pickup)}</p>` : ''}
      ${capital && item.detail ? `<p class="fb-guide-note">${escape(item.detail)}</p>` : ''}`;
    const questionSection = canAsk && questions.length
      ? `<section class="fb-guide-questions"><h3>${source}</h3><p>Choose one to edit in ${item.ownerUid ? 'Tawaran' : 'a demo chat'}.</p>${questionButtons}</section>`
      : '';
    const el = openDialog('Tulong sa deal', facts + questionSection +
      (ownListing || demoAuthor ? `<p class="fb-guide-note">${ownListing ? 'Your listing.' : 'Practice listing for this role.'} Open Tawaran for conversations.</p><button type="button" class="fb-secondary" data-guide-inbox>Open Tawaran</button>` : ''), 'fb-guide-dialog');
    el.querySelector('[data-guide-inbox]')?.addEventListener('click', () => { el.close(); api.go('chat'); });
    const buttons = el.querySelectorAll('[data-guide-question]');
    for (const button of buttons) button.onclick = async () => {
      if (role !== api.role() || scope !== api.localScope()) {
        el.close();
        api.toast('Your market changed. Reopen the listing to continue.');
        return;
      }
      if (api.isShared() && !api.session().uid) { api.toast('Connect to the market to open a chat.'); return; }
      const current = api.listings().find(row => row.id === item.id && row.ownerUid === item.ownerUid);
      if (!current || current.closed) { api.toast('This listing is unavailable.'); return; }
      buttons.forEach(b => b.disabled = true);
      try { await openChat(current, questions[Number(button.dataset.guideQuestion)], el); }
      finally { buttons.forEach(b => b.disabled = false); }
    };
  }
  async function openChat(item, draft = '', origin = null) {
    if (api.observer()) return;
    if (!item.ownerUid) { openConversation(item,null,draft); return; }
    const uid = api.session().uid;
    if (item.ownerUid===uid) { api.go('chat'); return; }
    if (api.session().mode!=='online') { api.toast('Reconnect to open this conversation.'); return; }
    try {
      const thread=await api.backend.openThread(item,api.profile().name);
      if (api.session().uid !== uid || (origin && !origin.open)) return;
      openConversation(item,thread,draft);
    } catch { api.toast('Could not open the conversation. Check your connection and try again.'); }
  }
  function openConversation(item,shared,draft = '') {
    const mine=api.session().uid;
    const thread=shared ? {name:shared.ownerUid===mine?shared.buyerName:shared.ownerName,place:'Private conversation',messages:[]} :
      threads().find(t=>t.id===item.id) || makeThread(item);
    if(!shared) saveThread(thread);
    let unsubscribe;

    const offer = 'Offer ' + money(item.price) + (item.unit ? '/' + item.unit : '');
    const requestingSupply = ['Buying','Looking for'].includes(item.kind) && item.category !== 'Capital';
    const responding = shared ? shared.ownerUid !== mine : item.person !== api.profile().name;
    const chips = [requestingSupply && responding ? 'May supply ako' : 'Deal','Pwede bawasan?',item.category === 'Capital' ? 'Discuss terms' : 'Schedule Pickup'];
    if(Number.isFinite(item.price)) chips.push(offer);
    const el = openDialog(thread.name, `<p class="fb-chat-place">${icon('pin',16)}${escape(thread.place)}<span>${shared?'Shared market':'Demo chat'}</span></p>
      <div class="fb-chat-listing"><span class="fb-tile">${icon(presetsForCategory(item.category))}</span><div><small>${item.retail ? 'Retail Place' : escape(item.kind)}</small><strong>${escape(item.title)}</strong></div><b>${Number.isFinite(item.price)?money(item.price):''}<small>${item.unit ? '/'+escape(item.unit):''}</small></b></div>
      <details class="fb-listing-detail"><summary>Listing details ${item.quantity?'· '+escape(item.quantity):''}</summary><p>${escape(item.detail || item.title)}</p>${item.destination ? `<p>Route · ${escape(item.place)} → ${escape(item.destination)}</p>` : ''}${BuddyMedia.markup(item.video, 'Watch listing video')}${item.retail ? `<p><b>${escape(item.retail.shop)}</b> · Pickup · ${escape(item.retail.pickup)}, ${escape(item.place)}</p>` : ''}</details>
      <div class="fb-messages" aria-label="Chat messages" role="log" aria-live="polite" tabindex="0"></div>
      <div class="fb-chat-bottom"><div class="fb-replies" aria-label="Quick replies">${chips.map((chip,i) => `<button type="button" data-reply="${i}">${escape(chip)}</button>`).join('')}</div>
      <form class="fb-send"><input aria-label="Your message" maxlength="700" placeholder="Message or video link…" autocomplete="off" required><button class="fb-icon-btn" type="submit" aria-label="Send message">${icon('send',20)}</button></form></div>`, 'fb-chat-dialog', () => {
      unsubscribe?.();
      const panel = document.querySelector('[data-fb-inbox]');
      if (panel) renderChat(panel.parentElement);
    });
    const log = el.querySelector('.fb-messages');
    function addBubble(msg) {
      const wrap = document.createElement('div');
      wrap.className = 'fb-message fb-' + (msg.side === 'me' ? 'me' : 'them');
      const label = msg.side === 'me' ? 'You' : thread.name;
      wrap.innerHTML = `<span class="fb-sr">${escape(label)}</span><p>${escape(msg.text)}</p>${BuddyMedia.markup(BuddyMedia.linkIn(msg.text))}<time datetime="${new Date(msg.time).toISOString()}">${escape(shortTime(msg.time))}</time>`;
      log.append(wrap);
    }
    for (const msg of thread.messages) addBubble(msg);
    log.scrollTop = log.scrollHeight;
    const field = el.querySelector('.fb-send input');
    if (draft) {
      field.value = draft;
      field.focus();
      field.setSelectionRange(draft.length,draft.length);
    }
    if (shared) {
      unsubscribe=api.backend.watchMessages(shared.id,messages=>{
        log.replaceChildren();
        if (!messages.length) log.textContent='Kumusta! Start the conversation.';
        for (const msg of messages) addBubble({side:msg.senderUid===mine?'me':'them',text:msg.text,time:msg.time || Date.now()});
        log.scrollTop=log.scrollHeight;
      },()=>{log.textContent='Connection interrupted. Reopen this conversation to reconnect.';});
    }
    let sending=false;
    async function send(text) {
      if (sending || !text.trim()) return;
      if (shared) {
        sending=true;
        const controls=el.querySelectorAll('.fb-send button,[data-reply]');
        controls.forEach(btn=>btn.disabled=true);
        try {
          await api.backend.sendMessage(shared.id,text.trim());
          if (field.value===text) field.value='';
        } catch { api.toast('Message could not be sent. Try again.'); }
        finally { sending=false; controls.forEach(btn=>btn.disabled=false); }
        return;
      }
      const message = {side:'me', text:text.trim(), time:Date.now()};
      const reply = {side:'them',text:replyTo(message.text,item),time:Date.now()};
      thread.messages.push(message,reply);
      saveThread(thread);
      addBubble(message);
      addBubble(reply);
      log.scrollTop = log.scrollHeight;
      field.value = '';
    }
    el.querySelectorAll('[data-reply]').forEach(button => button.onclick = () => send(chips[Number(button.dataset.reply)]));
    el.querySelector('.fb-send').onsubmit = event => { event.preventDefault(); send(field.value); field.focus(); };
  }
  function presetsForCategory(category) {
    if (category === 'Logistics') return 'truck';
    return {Crops:'crop',Equipment:'tractor',Inputs:'box',Capital:'coin',Livestock:'livestock'}[category] || 'crop';
  }

  const advisories = [
    {id:'weather',type:'Weather',symbol:'sun',agency:'PAGASA',date:'Advisory no. 6 · 3 November 2026',title:'Check the El Niño outlook',summary:'Plan irrigation around your regional rainfall outlook.',body:'PAGASA publishes monthly El Niño advisories and regional farm weather outlooks. Check the latest issue for your province before planning irrigation or planting.',linkText:'View PAGASA advisories',url:'https://pagasa.dost.gov.ph/climate/el-nino-la-nina/advisories'},
    {id:'asf',type:'Livestock health',symbol:'livestock',agency:'Bureau of Animal Industry',date:'Bulletin no. 20 · 6 November 2026',title:'African swine fever bulletin',summary:'See which municipalities reported cases in the November bulletin.',body:'The bulletin lists active cases as of its issue date. Check with your municipal veterinarian for current local advice before arranging livestock transport.',linkText:'Open BAI bulletin',url:'https://www.bai.gov.ph/Reports/DownloadFile?Id=830'},
    {id:'kadiwa',type:'DA programs',symbol:'buyer',agency:'Department of Agriculture',date:'Program launch · 14 September 2019',title:'Meet buyers through KADIWA',summary:'Learn how farmers and cooperatives can supply community markets.',body:'KADIWA links producers with consumers through local markets. Ask your municipal agriculture office about nearby selling sites, registration, and the next market day.',linkText:'Read about KADIWA',url:'https://www.da.gov.ph/kadiwa-ni-ani-at-kita-project-launched/'}
  ];
  function renderAdvisory(container) {
    container.innerHTML = `<section class="fb-screen"><header class="fb-page-head"><h1>Farm advisories</h1><p>Weather, animal health, and programs from government sources.</p></header><div class="fb-source-caption">${icon('bulletin',19)} Selected government publications · Check the issue date before acting.</div>
      <div class="fb-advisories">${advisories.map(a => `<article class="fb-panel fb-advisory"><div class="fb-advisory-top"><span class="fb-tile fb-tile-${a.id}">${icon(a.symbol,25)}</span><span class="fb-type">${a.type}</span></div><h2>${a.title}</h2><p>${a.summary}</p><div class="fb-agency">${icon('shield',17)} ${a.agency}</div><small class="fb-source-date">${a.date}</small><button type="button" class="fb-secondary" data-advisory="${a.id}">Read advisory</button></article>`).join('')}</div></section>`;
    container.querySelectorAll('[data-advisory]').forEach(button => button.onclick = () => openAdvisory(button.dataset.advisory));
  }
  function openAdvisory(id) {
    const a = advisories.find(item => item.id === id) || advisories[0];
    openDialog(a.title, `<div class="fb-advisory-detail"><div class="fb-agency">${icon('shield',17)} Official source · ${a.agency}</div><small class="fb-source-date">${a.date}</small><p>${a.body}</p><a class="fb-primary" target="_blank" rel="noopener noreferrer" href="${a.url}">${a.linkText}<span class="fb-sr"> (opens in a new tab)</span></a></div>`);
  }

  window.Flows = {init:options => { api = options; }, openRoles, openSettings, openAbout, openFeatureFilm, startPost, closeDialog, renderPost, renderChat, openChat, openTradeGuide, renderAdvisory, openAdvisory};
})();

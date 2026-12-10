(() => {
  'use strict';

  const roles = ['Farmer', 'Transporter', 'Buyer', 'Seller', 'Investor', 'Observer'];
  const roleLabel = role => ({Transporter:'Logistics / Transporter', Observer:'Observer / Student'})[role] || role;
  const headings = {
    signin: 'Sign in to Agri Buddy', register: 'Create your account', reset: 'Reset your password',
    account: 'Your account', profile: 'Your market profile', connection: 'Market connection'
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  let api;
  let dialog;
  let screen;
  let pending;
  let identity;
  let initialScreen;
  let stopRank;

  function account() { return api.session()?.account; }
  function member() { return Boolean(account() && !account().isAnonymous); }
  function displayName() { return account()?.profile?.name || api.profile()?.name || ''; }
  function identityKey() {
    const s = api.session();
    return JSON.stringify([s?.uid || '', Boolean(s?.account && !s.account.isAnonymous)]);
  }
  function button(label, action, primary = false) {
    return `<button type="button" class="ac-button ${primary ? 'ac-primary' : 'ac-secondary'}" data-ac="${action}">${label}</button>`;
  }
  function link(label, action) {
    return `<button type="button" class="ac-link" data-ac="${action}">${label}</button>`;
  }
  function emailField(value = '') {
    return `<label class="ac-field">Email address<input name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" autocapitalize="none" spellcheck="false" required value="${escape(value)}"></label>`;
  }
  function passwords(register) {
    const confirmation = register ? '<label class="ac-field">Confirm password<input name="confirmation" type="password" autocomplete="new-password" maxlength="128" required></label>' : '';
    return `<label class="ac-field">Password<input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" ${register ? 'minlength="8" maxlength="128" aria-describedby="ac-password-help"' : ''} required></label>${register ? '<span class="ac-help" id="ac-password-help">Use at least 8 characters.</span>' : ''}
      ${confirmation}<label class="ac-checkbox"><input type="checkbox" name="showPassword">Show password${register ? 's' : ''}</label>`;
  }
  function profileFields(p) {
    return `<label class="ac-field">Market display name<input name="name" autocomplete="nickname" maxlength="60" required value="${escape(p.name)}"></label>
      <label class="ac-field">Municipality or city<input name="place" autocomplete="address-level2" maxlength="48" required value="${escape(p.place)}"></label>
      <fieldset class="ac-roles"><legend>Primary market role</legend><div>${roles.map(role => `<label><input type="radio" name="role" value="${role}" ${role === (p.role || 'Farmer') ? 'checked' : ''} required><span>${roleLabel(role)}</span></label>`).join('')}</div></fieldset>
      <p class="ac-help">Your display name and location appear on your listings. Your email is visible only in your account.</p>`;
  }
  function tabs() {
    return `<div class="ac-tabs" role="group" aria-label="Account access">${['signin','register'].map(s => `<button type="button" data-ac="${s}" aria-pressed="${s === screen}">${s === 'signin' ? 'Sign in' : 'Register'}</button>`).join('')}</div>`;
  }
  function guestForm(email) {
    const register = screen === 'register';
    const guestWork = !register && api.hasGuestWork?.();
    const p = api.profile() || {};
    return `${tabs()}
      <p class="ac-intro">${register ? 'Create a market profile to post listings and negotiate deals.' : 'Sign in to post, message members, and manage your deals.'}</p>
      <form class="ac-form" data-submit="${screen}">
        ${register ? profileFields({...p,name:p.name === 'Guest' ? '' : p.name,role:api.role()}) : ''}
        ${emailField(email)}${passwords(register)}
        ${guestWork ? '<label class="ac-checkbox ac-notice"><input type="checkbox" name="switchAccount" required><span>I want to switch to an existing account. My guest listings and chats stay with this guest identity. To keep access, I can register this guest first.</span></label>' : ''}
        <button class="ac-button ac-primary" type="submit">${register ? 'Create account' : 'Sign in'}</button>
      </form>${register ? '' : link('Forgot password?', 'reset')}`;
  }
  function memberPanel() {
    const a = account();
    const p = a.profile || {};
    const role = p.role || api.role();
    return `<div class="ac-member"><strong>${escape(displayName())}</strong><span>${escape(a.email)}</span>
      <span class="ac-badge ${a.emailVerified ? 'ac-verified' : ''}">${a.emailVerified ? 'Email verified' : 'Email unverified'}</span></div>
      ${a.emailVerified ? '' : `<p class="ac-intro">Open the verification link sent to your inbox, then check your status here.</p>
      <div class="ac-pair">${button('Send verification email', 'verify')}${button('Check status', 'refresh')}</div>`}
      <dl class="ac-summary"><div><dt>Primary role</dt><dd>${escape(roleLabel(role))}</dd></div><div><dt>Location</dt><dd>${escape(p.place || 'Add municipality')}</dd></div></dl>
      ${role === 'Observer' ? '' : '<section class="ac-rank" aria-labelledby="ac-rank-title"><h3 id="ac-rank-title">Your member rank</h3><div data-ac-rank aria-live="polite">Loading rank…</div></section>'}
      <div class="ac-account-actions">${button('Edit market profile', 'profile', true)}${role === 'Farmer' ? button('Farm Pro', 'farm-pro') : ''}</div>
      <div class="ac-account-links">${link('Reset password', 'reset')}${link('Sign out', 'logout')}</div>`;
  }
  function body(email) {
    if (screen === 'signin' || screen === 'register') return guestForm(email);
    if (screen === 'account') return memberPanel();
    if (screen === 'profile') return `<form class="ac-form" data-submit="profile">${profileFields(account().profile || {...api.profile(),role:api.role()})}<button class="ac-button ac-primary" type="submit">Save profile</button></form>${link('Back to account','account')}`;
    if (screen === 'reset') return `<p class="ac-intro">Enter the email you use for Agri Buddy. Look for the reset link in your inbox or spam folder.</p><form class="ac-form" data-submit="reset">${emailField(email || account()?.email)}<button class="ac-button ac-primary" type="submit">Send reset link</button></form>${link(member() ? 'Back to account' : 'Back to sign in', member() ? 'account' : 'signin')}`;
    const mode = api.session()?.mode;
    if (mode === 'connecting') return '<p class="ac-intro" role="status">Connecting to the market…</p>';
    return `<p class="ac-intro">${mode === 'local' ? 'This device is in practice mode. Choose Shared Agri Buddy market in connection settings to register or sign in.' : 'The shared market is unavailable. Check your internet connection and reconnect.'}</p>${button('Connection settings','settings',true)}`;
  }
  function draw(destination, email = '', focus = true) {
    if (!dialog?.open) return;
    stopRank?.(); stopRank = undefined;
    const connected = api.session()?.mode === 'online';
    screen = connected ? destination : 'connection';
    if (connected && member() && ['signin','register'].includes(screen)) screen = 'account';
    if (connected && !member() && ['account','profile'].includes(screen)) screen = 'signin';
    identity = identityKey();
    dialog.innerHTML = `<div class="ac-top"><img src="mark.svg" width="35" height="35" alt=""><button type="button" class="ac-close" data-ac="close" aria-label="Close account">×</button></div>
      <h2 id="ac-title" tabindex="-1">${headings[screen]}</h2><div class="ac-body">${body(email)}</div>
      <p data-ac-status class="ac-status" aria-live="polite" aria-atomic="true"></p>`;
    const rank = dialog.querySelector('[data-ac-rank]');
    if (rank) stopRank = api.backend.watchReviews(api.session().uid, rows => {
      rank.innerHTML = AgriBuddy.rankMarkup(rows, true);
    }, () => { rank.textContent = 'Could not load your rank. Reopen your account to try again.'; });
    dialog.scrollTop = 0;
    if (focus) dialog.querySelector('h2').focus({preventScroll:true});
  }
  function report(message, error = false) {
    if (!dialog?.open) { api.toast?.(message); return; }
    const status = dialog.querySelector('[data-ac-status]');
    status.textContent = message;
    status.classList.toggle('ac-error', error);
    if (message) status.scrollIntoView({block:'nearest'});
  }
  function lock(working) {
    dialog.setAttribute('aria-busy', String(working));
    dialog.querySelectorAll('button:not([data-ac="close"]), form input').forEach(el => { el.disabled = working; });
  }

  async function act(action, values) {
    if (pending || !dialog?.open) return;
    // A late operation must never redraw a different account dialog.
    const ticket = {dialog};
    pending = ticket;
    const sameDialog = () => pending === ticket && dialog === ticket.dialog && dialog.open;
    lock(true); report('');
    try {
      const backend = api.backend;
      const email = values?.get('email')?.trim();
      const marketProfile = () => ({name:values.get('name').trim(),place:values.get('place').trim(),role:values.get('role')});
      if (action === 'register') {
        const result = await backend.register(email, values.get('password'), marketProfile());
        if (!sameDialog()) return;
        draw('account');
        const message = result.verificationSent ? 'Account created. Check your email for the verification link.' : 'Account created. You can send a verification email from here.';
        report(result.profileSaved ? message : message + ' Select Edit market profile to save your details.');
      } else if (action === 'signin') {
        await backend.signIn(email, values.get('password'));
        if (sameDialog()) draw('account');
      } else if (action === 'reset') {
        await backend.resetPassword(email);
        if (sameDialog()) report('If an account uses that address, a password reset link will arrive by email.');
      } else if (action === 'verify') {
        await backend.sendVerification();
        if (sameDialog()) report('Verification email sent. Check your inbox or spam folder.');
      } else if (action === 'refresh') {
        await backend.refreshVerification();
        if (sameDialog()) {
          draw('account');
          report(account()?.emailVerified ? 'Your email is verified.' : 'Verification is still pending. Open the link in your email, then check again.');
        }
      } else if (action === 'profile') {
        await backend.saveProfile(marketProfile());
        if (sameDialog()) { draw('account'); report('Market profile saved.'); }
      } else if (action === 'logout') {
        await backend.logout();
        if (sameDialog()) { dialog.close(); api.toast?.('Signed out'); }
      }
    } catch (error) {
      // The backend maps provider errors to safe, account-neutral messages.
      if (sameDialog()) report(error?.message || 'Try again when the shared market is available.', true);
    } finally {
      if (pending === ticket) {
        pending = null;
        if (dialog === ticket.dialog && dialog.open) lock(false);
      }
    }
  }
  function submit(event) {
    event.preventDefault();
    const form = event.target;
    const controls = form.elements;
    const name = controls.namedItem('name');
    const place = controls.namedItem('place');
    const password = controls.namedItem('password');
    const confirmation = controls.namedItem('confirmation');
    for (const field of [name,place]) {
      if (field && !field.value.trim()) {
        field.setCustomValidity('Please enter a value.'); field.reportValidity(); return;
      }
    }
    if (confirmation && password.value !== confirmation.value) {
      confirmation.setCustomValidity('Passwords must match.'); confirmation.reportValidity(); return;
    }
    act(form.dataset.submit,new FormData(form));
  }
  function click(event) {
    const el = event.target.closest('[data-ac]');
    if (!el) return;
    const action = el.dataset.ac;
    if (action === 'close') { dialog.close(); return; }
    if (pending) return;
    if (action === 'settings') { dialog.close(); api.openSettings(); return; }
    if (action === 'farm-pro') { dialog.close(); api.openFarmPro(); return; }
    if (action === 'signin' || action === 'register' || action === 'reset' || action === 'account' || action === 'profile') {
      if (screen !== action) draw(action, dialog.querySelector('[name="email"]')?.value);
    } else { act(action); }
  }
  function open(preferred) {
    if (dialog?.open) return;
    initialScreen = preferred === 'register' ? 'register' : 'signin';
    const el = document.createElement('dialog');
    const opener = document.activeElement;
    el.className = 'ac-dialog'; el.setAttribute('aria-labelledby','ac-title');
    el.addEventListener('submit', submit);
    el.addEventListener('click', click);
    el.addEventListener('input', event => {
      if (event.target.matches('input')) {
        event.target.setCustomValidity('');
        const confirm = el.querySelector('input[name="confirmation"]');
        if (confirm && event.target.name === 'password') confirm.setCustomValidity('');
      }
      if (event.target.name === 'showPassword') {
        el.querySelectorAll('input[name="password"], input[name="confirmation"]').forEach(field => {
          field.type = event.target.checked ? 'text' : 'password';
        });
      }
    });
    el.addEventListener('close', () => {
      el.remove(); if (dialog !== el) return;
      stopRank?.(); stopRank = undefined;
      dialog = null;
      if (opener?.isConnected && !document.querySelector('dialog[open]')) opener.focus({preventScroll:true});
    }, {once:true});
    document.body.append(el); dialog = el;
    el.showModal(); draw(initialScreen);
  }
  function sync() {
    if (!dialog?.open) return;
    const mode=api.session()?.mode;
    const changedUser=identity!==identityKey();
    if (changedUser && (!pending || !api.session()?.uid)) {
      draw(member() ? 'account' : initialScreen);
    } else if (!pending && (mode !== 'online' || screen === 'connection' || screen === 'account')) {
      draw(member() ? 'account' : initialScreen, '', false);
    }
  }
  window.FarmbookAccounts = {init:options => { api=options; }, open, sync};
})();

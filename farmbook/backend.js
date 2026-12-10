(() => {
  'use strict';
  let shared;
  let startup;
  const cloudConfigured = () => {
    const config = window.FarmbookFirebaseConfig;
    return Boolean(config?.projectId && config.apiKey && config.enabled !== false);
  };
  function connection() {
    try {
      const saved = localStorage.getItem('farmbook.connection');
      if (saved === 'cloud') return cloudConfigured() ? 'cloud' : 'device';
      if (saved === 'device' || saved === 'emulator') return saved;
    } catch { /* Restricted storage can still use the default mode. */ }
    return cloudConfigured() ? 'cloud' : 'device';
  }
  async function start(callbacks) {
    const mode = connection();
    let status = 'connecting', reason = '';
    const report = (state = status, error = reason) => {
      status = state;
      reason = error;
      callbacks.onState?.({mode:status, uid:shared?.uid() || '', account:shared?.account() || null, error:reason});
    };
    if (mode === 'device') { report('local'); return; }
    report('connecting');
    try {
      if (mode === 'cloud' && !cloudConfigured()) throw new Error('Missing cloud configuration');
      if (!startup) {
        startup = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'firebase-shared.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        });
      }
      await startup;
      const config = mode === 'emulator' ? {
        projectId: 'demo-phil-agribuddy', appId: 'phil-agribuddy-emulator', apiKey: 'demo-phil-agribuddy-emulator-key'
      } : window.FarmbookFirebaseConfig;
      shared = await window.createFarmbookSession(config, mode === 'emulator', {...callbacks, onAccount: () => { if (shared) report(); }}, () => report('error', 'Could not read shared data. Check the connection and database permissions.'));
      report('online', '');
    } catch {
      report('error', mode === 'emulator'
        ? 'Local testing server unavailable. Check Firebase emulators and both USB port connections.'
        : 'Could not connect to Firebase. Check your connection and shared database setup.');
    }
  }
  function requireSession() {
    if (!shared) throw new Error('Connect to the shared market first.');
    return shared;
  }
  window.FarmbookBackend = {
    start, connection, cloudConfigured, uid: () => shared?.uid() || '',
    register: (email,password,profile) => requireSession().register(email,password,profile),
    signIn: (email,password) => requireSession().signIn(email,password),
    logout: () => requireSession().logout(),
    sendVerification: () => requireSession().sendVerification(),
    refreshVerification: () => requireSession().refreshVerification(),
    resetPassword: email => requireSession().resetPassword(email),
    saveProfile: profile => requireSession().saveProfile(profile),
    readFarmPro: () => requireSession().readFarmPro(),
    requestFarmPro: () => requireSession().requestFarmPro(),
    createListing: (item, photoDataUrl, videoFile) => requireSession().createListing(item, photoDataUrl, videoFile),
    readListingPhoto: id => requireSession().readListingPhoto(id),
    readListingVideo: id => requireSession().readListingVideo(id),
    setAvailability: (item, available) => requireSession().setAvailability(item, available),
    openThread: (item, buyerName) => requireSession().openThread(item, buyerName),
    watchMessages: (id, onMessages, onError) => requireSession().watchMessages(id, onMessages, onError),
    sendMessage: (id, text) => requireSession().sendMessage(id, text),
    watchListingAvailability: (id, next, fail) => requireSession().watchListingAvailability(id, next, fail),
    watchDeal: (id, next, fail) => requireSession().watchDeal(id, next, fail),
    proposeDeal: (id, terms) => requireSession().proposeDeal(id, terms),
    respondDeal: (id, offer, status) => requireSession().respondDeal(id, offer, status),
    advanceDelivery: (id, offer, status) => requireSession().advanceDelivery(id, offer, status),
    publishCommunity: post => requireSession().publishCommunity(post),
    watchCommunity: (next, fail) => requireSession().watchCommunity(next, fail),
    communityActivity: (id, note, liked) => requireSession().communityActivity(id, note, liked),
    watchCommunityActivity: (id, next, fail) => requireSession().watchCommunityActivity(id, next, fail),
    saveReview: (uid, threadId, rating) => requireSession().saveReview(uid, threadId, rating),
    watchReviews: (uid, next, fail) => requireSession().watchReviews(uid, next, fail)
  };
})();

'use strict';
(() => {
  const formats = ['portrait','landscape'];
  const mediaBase = location.hostname === 'appassets.androidplatform.net'
    ? 'https://phil-agribuddy.web.app/media/'
    : new URL('../media/', document.baseURI).href;

  function open(openDialog, playOnOpen, returnTo) {
    const initialFormat = matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape';
    const dialog = openDialog('Kanino mo ibebenta?',
      '<div class="film-formats" role="group" aria-label="Video format">' +
      formats.map(format => '<button type="button" data-film-format="'+format+'">'+format[0].toUpperCase()+format.slice(1)+'</button>').join('') +
      '</div><video class="film-player" controls playsinline preload="none" crossorigin="anonymous" aria-label="Original app demonstration">' +
      '<track kind="captions" srclang="fil" label="Filipino / Taglish"><track kind="subtitles" srclang="en" label="English"></video>' +
      '<p role="status" class="film-status" hidden></p><details class="film-summary"><summary>Read the demo</summary>' +
      '<p>A farmer in Bayambang attaches a photo and posts 80 kg of dry palay at ₱24/kg. For the matching grade, the October 2026 PSA benchmark in Pangasinan is ₱24.72/kg.</p>' +
      '<p>A transporter who wants to buy the palay opens Tawaran and asks about pickup. The farmer replies from a second account. The demo also opens Retail Place and the role selector.</p></details>',
      'film-dialog', () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        returnTo?.();
      });
    const video = dialog.querySelector('video');
    video.querySelector('[srclang="fil"]').src = mediaBase+'farmbook-features-fil.vtt';
    video.querySelector('[srclang="en"]').src = mediaBase+'farmbook-features.vtt';
    const status = dialog.querySelector('.film-status');
    const buttons = [...dialog.querySelectorAll('[data-film-format]')];
    let selected;

    function select(format, play) {
      if (selected === format) return;
      const position = video.currentTime || 0;
      selected = format;
      dialog.dataset.orientation = format;
      for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.filmFormat === format));
      status.hidden = true;
      video.pause();
      video.poster = 'assets/features-'+format+'.webp';
      video.onloadedmetadata = () => {
        if (position && Number.isFinite(video.duration)) video.currentTime = Math.min(position,video.duration);
      };
      video.src = mediaBase+'farmbook-features-'+format+'.mp4';
      if (play) video.play().catch(() => { /* Native controls remain available when autoplay is disabled. */ });
    }
    video.onerror = () => {
      if (!dialog.open) return;
      status.hidden = false;
      status.textContent = 'Video unavailable. Check your connection and reopen the demo, or read it below.';
    };
    for (const button of buttons) button.onclick = () => select(button.dataset.filmFormat,!video.paused && !video.ended);
    select(initialFormat,playOnOpen);
  }
  window.FarmbookFilm = {open};
})();

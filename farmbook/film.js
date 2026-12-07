'use strict';
(() => {
  const formats = ['portrait','landscape'];
  const mediaBase = 'assets/guide-media/';

  function open(openDialog, playOnOpen, returnTo) {
    const initialFormat = matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape';
    const dialog = openDialog('Make a deal on Agri Buddy',
      '<div class="film-formats" role="group" aria-label="Video format">' +
      formats.map(format => '<button type="button" data-film-format="'+format+'">'+format[0].toUpperCase()+format.slice(1)+'</button>').join('') +
      '</div><video class="film-player" controls playsinline preload="none" crossorigin="anonymous" aria-label="Agri Buddy market demonstration">' +
      '<track kind="captions" srclang="en" label="English"></video>' +
      '<p role="status" class="film-status" hidden></p><details class="film-summary"><summary>Read the demo</summary>' +
      '<p>A grower publishes a harvest listing with a photo. A buyer finds the listing, messages the grower, and sends an offer with the quantity, price and pickup terms. Both accounts see the deal status after the grower accepts.</p></details>',
      'film-dialog', () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        returnTo?.();
      });
    const video = dialog.querySelector('video');
    video.querySelector('[srclang="en"]').src = mediaBase+'agribuddy-en.vtt';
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
      video.poster = mediaBase+'agribuddy-'+format+'.webp';
      video.onloadedmetadata = () => {
        if (position && Number.isFinite(video.duration)) video.currentTime = Math.min(position,video.duration);
      };
      video.src = mediaBase+'agribuddy-'+format+'.mp4';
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

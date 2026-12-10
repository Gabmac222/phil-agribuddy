(() => {
  'use strict';
  function parse(value) {
    if (!value || value.length > 500) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
      const parts = url.pathname.split('/').filter(Boolean);
      const youtube = url.hostname === 'youtu.be' ? parts[0] :
        ['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname) ?
          (['shorts','embed','live'].includes(parts[0]) ? parts[1] : url.searchParams.get('v')) : '';
      if (/^[\w-]{11}$/.test(youtube || '')) {
        return {src:'https://www.youtube-nocookie.com/embed/' + youtube, link:'https://www.youtube.com/watch?v=' + youtube};
      }
      if (['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(url.hostname) && /^\d+$/.test(parts.at(-1) || '')) {
        const id = parts.at(-1);
        return {src:'https://player.vimeo.com/video/' + id, link:'https://vimeo.com/' + id};
      }
      if (/\.(mp4|webm)$/i.test(url.pathname)) return {src:url.href, link:url.href, direct:true};
    } catch { /* Invalid or unsupported URL. */ }
    return null;
  }
  const escape = value => String(value).replace(/[&"<>]/g, c => ({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'})[c]);
  const videoTypes = ['video/mp4','video/webm'];
  const uploadHint = 'Choose an MP4 or WebM clip up to 750 KiB.';
  const uploads = new WeakMap();

  function acceptsFile(file) {
    const knownType = videoTypes.includes(file.type);
    const unknownType = !file.type || file.type === 'application/octet-stream';
    return file.size >= 16 && file.size <= 750 * 1024 &&
      (knownType || (unknownType && /\.(mp4|webm)$/i.test(file.name)));
  }
  function markup(value, label = 'Watch video') {
    const media = parse(value);
    return media ? `<details class="buddy-video"><summary>${escape(label)}</summary><div data-video-source="${escape(media.link)}"></div><a href="${escape(media.link)}" target="_blank" rel="noopener noreferrer">Open video link</a></details>` : '';
  }
  function listing(item) {
    if (item.hasVideo !== true) return markup(item.video, 'Watch listing video');
    return `<details class="buddy-video"><summary>Watch listing video</summary><div data-listing-video="${escape(item.id)}"></div></details>`;
  }
  function showPlayer(slot, media) {
    const player = document.createElement(media.direct ? 'video' : 'iframe');
    if (media.direct) {
      player.controls = true;
      player.playsInline = true;
      player.preload = 'metadata';
    } else {
      player.title = 'Shared video';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
    }
    player.src = media.src;
    slot.replaceChildren(player);
  }
  async function showUpload(panel, slot) {
    const request = Symbol();
    uploads.set(slot, request);
    const active = () => panel.open && panel.isConnected && uploads.get(slot) === request;
    const status = document.createElement('p');
    status.setAttribute('role','status');
    status.textContent = 'Loading video…';
    slot.replaceChildren(status);
    try {
      const src = await window.FarmbookBackend.readListingVideo(slot.dataset.listingVideo);
      if (!src) throw new Error('Video unavailable');
      if (active()) showPlayer(slot, {src, direct:true});
    } catch {
      if (active()) status.textContent = 'Video unavailable. Close and reopen to try again.';
    }
  }
  document.addEventListener('toggle', event => {
    const panel = event.target;
    if (!panel.matches?.('.buddy-video')) return;
    const slot = panel.querySelector('[data-video-source], [data-listing-video]');
    if (!slot) return;
    slot.replaceChildren();
    if (!panel.open) { uploads.delete(slot); return; }
    if (slot.hasAttribute('data-listing-video')) { showUpload(panel, slot); return; }
    const media = parse(slot.dataset.videoSource);
    if (media) showPlayer(slot, media);
  }, true);
  function linkIn(text) {
    return (text.match(/https:\/\/[^\s<>]+/g) || [])
      .map(value => value.replace(/[.,!?)]+$/, ''))
      .find(value => parse(value));
  }
  window.BuddyMedia = {parse, markup, listing, linkIn, acceptsFile, uploadHint, hint:'YouTube, Vimeo, or a direct HTTPS MP4/WebM link'};
})();

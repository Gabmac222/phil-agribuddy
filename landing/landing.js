"use strict";
const film = document.querySelector("#film");
const video = film.querySelector("video");
const format = document.querySelector("#film-format");
const launchFilm = document.querySelector("[data-film]");

function loadCut(play, position = 0) {
  const selected = format.value === "portrait" ? "portrait" : "landscape";
  film.dataset.format = selected;
  video.poster = "./app/assets/guide-media/agribuddy-" + selected + ".webp";
  video.onloadedmetadata = () => {
    if (position && Number.isFinite(video.duration)) video.currentTime = Math.min(position, video.duration);
  };
  video.src = "./app/assets/guide-media/agribuddy-" + selected + ".mp4";
  if (play) video.play().catch(() => { /* Playback remains available in the native controls. */ });
}

launchFilm.addEventListener("click", event => {
  if (typeof film.showModal !== "function") return;
  event.preventDefault();
  format.value = matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape";
  film.showModal();
  loadCut(true);
});
format.addEventListener("change", () => loadCut(!video.paused && !video.ended, video.currentTime));
document.querySelector("#close-film").addEventListener("click", () => film.close());
film.addEventListener("close", () => {
  video.pause();
  video.removeAttribute("src");
  video.load();
});
film.addEventListener("click", event => {
  if (event.target !== film) return;
  const bounds = film.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) film.close();
});

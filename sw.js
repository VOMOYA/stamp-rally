"use strict";
const CACHE = "stamp-rally-20261201140405";
const FILES = [
  "./",
  "acc-bow.webp",
  "acc-broom.webp",
  "acc-cape.webp",
  "acc-carrotbag.webp",
  "acc-deerstalker.webp",
  "acc-gradcap.webp",
  "acc-hanamaru.webp",
  "acc-magnifier.webp",
  "acc-notebell.webp",
  "acc-notebook.webp",
  "acc-numpendant.webp",
  "acc-onigiri.webp",
  "acc-pencilwand.webp",
  "acc-picturebook.webp",
  "acc-ribbonstick.webp",
  "acc-starballoon.webp",
  "acc-straw.webp",
  "acc-tophat.webp",
  "adventure-map-start.webp",
  "buddy-kitten.webp",
  "buddy-puppy.webp",
  "buddy-rabbit.webp",
  "buddy-unicorn.webp",
  "castle-garden.webp",
  "castle-hall.webp",
  "css/games.css",
  "css/kuku.css",
  "css/nakama.css",
  "css/proof.css",
  "index.html",
  "js/album.js",
  "js/app.js",
  "js/celebrate.js",
  "js/collection.js",
  "js/dress.js",
  "js/games/cards.js",
  "js/games/catch.js",
  "js/games/common.js",
  "js/games/hide.js",
  "js/games/rhythm.js",
  "js/games/wand.js",
  "js/kuku-data.js",
  "js/kuku.js",
  "js/logic.js",
  "js/maps.js",
  "js/nakama-figure.js",
  "js/name-pad.js",
  "js/play.js",
  "js/proof.js",
  "js/store-artifact.js",
  "js/store-local.js",
  "js/store.js",
  "magic-guide-ruffles.webp",
  "manifest.webmanifest",
  "moonlit-grove.webp",
  "nakama-chameleon.webp",
  "nakama-flamingo.webp",
  "nakama-fox.webp",
  "nakama-hamster.webp",
  "nakama-owl.webp",
  "nakama-pianomouse.webp",
  "nakama-squirrel.webp",
  "outfit-detective.webp",
  "outfit-flower.webp",
  "outfit-marine.webp",
  "outfit-rainbow.webp",
  "outfit-starry.webp",
  "pwa/icon-192.png",
  "pwa/icon-512.png",
  "star-tower.webp",
  "styles.css"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("stamp-rally-") && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    // 自分のファイル：しまってあるものをすぐ出す（?name= つきのURLも index.html として出す）
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request)));
  } else if (url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com")) {
    // 文字の形：ネットから取り、取れたらしまう。ネットがないときはしまった分を出す
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
      return response;
    }).catch(() => caches.match(request)));
  }
});

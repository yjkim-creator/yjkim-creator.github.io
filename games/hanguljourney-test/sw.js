// 앱 파일을 저장해 두어 처음 한 번 연 뒤에는 인터넷 없이 실행되게 한다.
// 앱 파일을 고치면 CACHE 버전을 올려야 기기에 새 파일이 내려간다.
const CACHE = "hangul-journey-4";
const FILES = [
  "./", "index.html", "style.css", "app.js", "domain.js", "fun.js", "manifest.webmanifest",
  "icon-180.png", "icon-192.png", "icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)),
  );
});

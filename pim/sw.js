/* PIM · app instalado: guarda o app no aparelho para abrir sem internet.
   Os envios ao sistema (POST ao Apps Script) não passam por aqui: quem guarda o que falta enviar é a fila do app. */
var VERSAO = '1.0.2', CACHE = 'pim-app-' + VERSAO, FONTES = 'pim-fontes';
var CASCO = ['./', './index.html', './config.js', './manifest.webmanifest', './icone-192.png', './icone-512.png', './icone-apple.png', './icone-maskable-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CASCO); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('pim-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {   // fontes: do aparelho primeiro
    e.respondWith(caches.open(FONTES).then(function (c) { return c.match(r).then(function (m) {
      return m || fetch(r).then(function (x) { c.put(r, x.clone()); return x; }).catch(function () { return new Response('', { status: 504 }); });
    }); }));
    return;
  }
  if (u.origin !== location.origin) return;
  // app e config: responde com o que está guardado e atualiza por trás (abre na hora, mesmo sem internet)
  var chave = r.mode === 'navigate' ? './index.html' : r;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(chave, { ignoreSearch: true }).then(function (m) {
      var rede = fetch(r).then(function (x) { if (x && x.ok) c.put(chave, x.clone()); return x; }).catch(function () { return m; });
      return m || rede;
    });
  }));
});

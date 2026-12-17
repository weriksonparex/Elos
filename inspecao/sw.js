/* Service worker do aplicativo da inspeção: guarda o aplicativo no aparelho para abrir sem internet.
   Os dados das inspeções NÃO passam por aqui (ficam no banco do aparelho e sobem pela ponte). */
var VERSAO = 'elos-inspecao-1.1.1';
var CASCO = ['./', 'index.html', 'config.js', 'manifest.webmanifest',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png'];
// leitor de PDF da NF-e e fontes: guardados para funcionar sem internet também
var EXTERNOS = ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) {
    return c.addAll(CASCO).then(function () {
      // externos: se não vierem agora, entram na primeira vez que forem usados
      return Promise.all(EXTERNOS.map(function (u) {
        return fetch(u, { mode: 'cors' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
      }));
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('elos-inspecao-') === 0 && k !== VERSAO; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function deFora(url) {
  return /^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//.test(url);
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                       // chamadas ao sistema (POST) passam direto
  var url = new URL(req.url);
  var meu = url.origin === self.location.origin;
  if (!meu && !deFora(req.url)) return;

  if (meu && (req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname) || /config\.js$/.test(url.pathname))) {
    // abre na hora com o que está guardado e, se houver internet, atualiza para a próxima vez
    var chave = req.mode === 'navigate' ? 'index.html' : req;
    e.respondWith(caches.open(VERSAO).then(function (c) {
      return c.match(chave, { ignoreSearch: true }).then(function (guardado) {
        var rede = fetch(req).then(function (r) {
          if (r && r.ok) c.put(chave, r.clone());
          return r;
        }).catch(function () { return null; });
        if (guardado) { e.waitUntil(rede); return guardado; }
        return rede.then(function (r) { return r || new Response('Sem internet e o aplicativo ainda não foi guardado neste aparelho. Abra uma vez com internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); });
      });
    }));
    return;
  }
  // ícones, leitor de PDF e fontes: o que está guardado primeiro
  e.respondWith(caches.open(VERSAO).then(function (c) {
    return c.match(req, { ignoreSearch: meu }).then(function (guardado) {
      if (guardado) return guardado;
      return fetch(req).then(function (r) {
        if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
        return r;
      });
    });
  }));
});

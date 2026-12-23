// Guarda os arquivos do app no aparelho para funcionar sem internet.
// Aumente o número da VERSAO sempre que mudar qualquer arquivo do app.
const VERSAO = 'treino-v8';
const ARQUIVOS = [
  './', 'index.html', 'estilo.css', 'tema.js', 'app.js', 'db.js', 'imc-oms.js', 'imc.js', 'questionario.js', 'treino.js', 'exercicio.js', 'backup.js', 'progresso.js', 'eu.js', 'manifest.webmanifest',
  'dados/exercicios.json',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSAO)
      .then((cache) => cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes
        .filter((n) => n.startsWith('treino-') && n !== VERSAO)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  if (new URL(evento.request.url).origin !== location.origin) return;
  evento.respondWith(
    caches.match(evento.request, { cacheName: VERSAO, ignoreSearch: true })
      .then((guardado) => guardado || fetch(evento.request))
  );
});

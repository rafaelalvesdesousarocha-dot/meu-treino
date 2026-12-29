// Guarda os arquivos do app no aparelho para funcionar sem internet.
// Aumente o número da VERSAO sempre que mudar qualquer arquivo do app.
const VERSAO = 'treino-v32';
const ARQUIVOS = [
  './', 'index.html', 'estilo.css', 'tema.js', 'app.js', 'db.js', 'imc-oms.js', 'imc.js', 'questionario.js', 'treino.js', 'exercicio.js', 'backup.js', 'progresso.js', 'sessao.js', 'eu.js', 'amigos.js', 'grupos.js', 'chat.js', 'xp.js', 'avisos.js', 'comparar.js', 'imagens.js', 'biblioteca.js', 'montador.js', 'duelo.js', 'ia.js', 'manifest.webmanifest',
  'dados/exercicios.json',
  'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSAO)
      .then(async (cache) => {
        await cache.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' })));
        // Guarda também as ilustrações. Se uma falhar, o app instala mesmo assim.
        const { exercicios } = await (await cache.match('dados/exercicios.json')).json();
        const imagens = [...new Set(exercicios.flatMap((e) => e.imagem ?? []))];
        await Promise.allSettled(imagens.map((url) => cache.add(url)));
      })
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

// Aviso de mensagem nova no grupo. O texto da mensagem não vem no aviso.
self.addEventListener('push', (evento) => {
  const { grupo, nome } = evento.data?.json() ?? {};
  evento.waitUntil(self.clients.matchAll({ type: 'window' }).then((janelas) => {
    if (janelas.some((j) => j.focused)) return; // com o app na tela não precisa
    return self.registration.showNotification('Meu Treino', {
      body: nome ? `Nova mensagem no grupo ${nome}` : 'Nova mensagem no grupo',
      tag: grupo, // várias mensagens do mesmo grupo viram um aviso só
      icon: 'icones/icone-192.png'
    });
  }));
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(self.clients.matchAll({ type: 'window' }).then((janelas) =>
    janelas.length ? janelas[0].focus() : self.clients.openWindow('./#amigos')));
});

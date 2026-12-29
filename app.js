// ---------- Menu e telas ----------
const TELAS = { inicio: 'Início', progressao: 'Progressão', eu: 'Eu', amigos: 'Amigos', treino: 'Treino', config: 'Configurações', exercicios: 'Exercícios' };

function mostrarTela() {
  const pedida = location.hash.slice(1);
  const tela = Object.hasOwn(TELAS, pedida) ? pedida : 'inicio';
  for (const nome of Object.keys(TELAS)) {
    document.getElementById('tela-' + nome).hidden = nome !== tela;
  }
  for (const link of document.querySelectorAll('nav a')) {
    if (link.dataset.tela === (tela === 'treino' ? 'inicio' : tela)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.getElementById('titulo').textContent = TELAS[tela];
  scrollTo(0, 0);
}
addEventListener('hashchange', mostrarTela);
mostrarTela();

// ---------- Tema ----------
const botoesTema = document.querySelectorAll('[data-tema][type="button"]');

function marcarTema() {
  const atual = document.documentElement.dataset.tema;
  for (const b of botoesTema) b.setAttribute('aria-pressed', String(b.dataset.tema === atual));
}
for (const botao of botoesTema) {
  botao.addEventListener('click', () => {
    aplicarTema(botao.dataset.tema);
    try { localStorage.setItem('tema', botao.dataset.tema); } catch (e) { /* sem armazenamento */ }
    marcarTema();
  });
}
marcarTema();

// ---------- Instalação ----------
let pedidoInstalar = null;
const botaoInstalar = document.getElementById('botao-instalar');
const textoInstalar = document.getElementById('texto-instalar');

if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
  textoInstalar.textContent = 'O app já está instalado.';
}
addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  pedidoInstalar = evento;
  botaoInstalar.hidden = false;
});
botaoInstalar.addEventListener('click', async () => {
  botaoInstalar.hidden = true;
  await pedidoInstalar.prompt();
  pedidoInstalar = null;
});
addEventListener('appinstalled', () => {
  botaoInstalar.hidden = true;
  textoInstalar.textContent = 'O app já está instalado.';
});

// ---------- Modo offline ----------
const estadoOffline = document.getElementById('estado-offline');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { estadoOffline.textContent = 'Pronto: o app já abre sem internet.'; })
    .catch(() => { estadoOffline.textContent = 'Não foi possível preparar o modo sem internet. Abra o app de novo com internet.'; });
} else {
  estadoOffline.textContent = 'Este navegador ou endereço não permite usar o app sem internet.';
}

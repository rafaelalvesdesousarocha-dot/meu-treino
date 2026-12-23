// Aplica o tema salvo antes de a tela aparecer (evita piscar).
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]').content = tema === 'escuro' ? '#111318' : '#f4f5f7';
}
function temaInicial() {
  try {
    const salvo = localStorage.getItem('tema');
    if (salvo) return salvo;
  } catch (e) { /* armazenamento bloqueado: segue o aparelho */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
}
aplicarTema(temaInicial());

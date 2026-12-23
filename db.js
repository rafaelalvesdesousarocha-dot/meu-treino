// Guarda os dados no aparelho (IndexedDB).
const BANCO = 'treino';

function abrirBanco() {
  return new Promise((ok, erro) => {
    const pedido = indexedDB.open(BANCO, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('perfil');
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => erro(pedido.error);
  });
}

async function operar(modo, acao) {
  const banco = await abrirBanco();
  try {
    return await new Promise((ok, erro) => {
      const transacao = banco.transaction('perfil', modo);
      const pedido = acao(transacao.objectStore('perfil'));
      transacao.oncomplete = () => ok(pedido.result);
      transacao.onerror = transacao.onabort = () => erro(transacao.error);
    });
  } finally {
    banco.close();
  }
}

const lerPerfil = () => operar('readonly', (loja) => loja.get('eu'));
const salvarPerfil = (perfil) => operar('readwrite', (loja) => loja.put(perfil, 'eu'));
const lerPlano = () => operar('readonly', (loja) => loja.get('plano'));
const salvarPlano = (plano) => operar('readwrite', (loja) => loja.put(plano, 'plano'));

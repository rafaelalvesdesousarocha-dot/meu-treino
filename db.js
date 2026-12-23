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
const lerItem = (chave) => operar('readonly', (loja) => loja.get(chave));
const salvarItem = (chave, valor) => operar('readwrite', (loja) => loja.put(valor, chave));
const apagarItem = (chave) => operar('readwrite', (loja) => loja.delete(chave));
const lerFotos = async () => (await lerTudo()).filter(([chave]) => chave.startsWith('foto:'));

// Um registro por exercício por dia. Serve para os recordes e gráficos.
const chaveRegistro = (id, dia) => `registro:${id}:${dia}`;
const lerRegistro = (id, dia) => operar('readonly', (loja) => loja.get(chaveRegistro(id, dia)));
const salvarRegistro = (id, dia, dados) => operar('readwrite', (loja) => loja.put(dados, chaveRegistro(id, dia)));

// Último dia anterior a "dia" em que algo foi anotado neste exercício.
async function ultimoRegistro(id, dia) {
  const faixa = IDBKeyRange.bound(chaveRegistro(id, ''), chaveRegistro(id, dia), false, true);
  const chaves = await operar('readonly', (loja) => loja.getAllKeys(faixa));
  for (const chave of chaves.reverse()) {
    const dados = await operar('readonly', (loja) => loja.get(chave));
    const preenchido = dados.minutos || dados.series?.some((s) => s.carga || s.reps);
    if (preenchido) return { dia: chave.split(':')[2], dados };
  }
  return null;
}

// Para o backup: lê tudo como pares [chave, valor].
async function lerTudo() {
  let chaves;
  const valores = await operar('readonly', (loja) => {
    chaves = loja.getAllKeys();
    return loja.getAll();
  });
  return chaves.result.map((chave, i) => [chave, valores[i]]);
}
// Apaga e grava na mesma transação: se algo falhar, nada muda.
const substituirTudo = (pares) => operar('readwrite', (loja) => {
  const pedido = loja.clear();
  for (const [chave, valor] of pares) loja.put(valor, chave);
  return pedido;
});

// Todos os registros de carga, para a tela de Progressão.
async function lerRegistros() {
  const faixa = IDBKeyRange.bound('registro:', 'registro:\uffff');
  let chaves;
  const valores = await operar('readonly', (loja) => {
    chaves = loja.getAllKeys(faixa);
    return loja.getAll(faixa);
  });
  return chaves.result.map((chave, i) => {
    const [, id, dia] = chave.split(':');
    return { id, dia, dados: valores[i] };
  });
}

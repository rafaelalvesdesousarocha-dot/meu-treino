// ---------- Exportar e importar backup ----------
// O arquivo leva tudo o que está no aparelho: respostas, treinos, cargas e (depois) fotos.

// Fotos são arquivos: viram texto (base64) para caber no backup.
function arquivoParaTexto(arquivo) {
  return new Promise((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok({ __arquivo: arquivo.type, base64: leitor.result.split(',')[1] });
    leitor.onerror = () => erro(leitor.error);
    leitor.readAsDataURL(arquivo);
  });
}

function textoParaArquivo({ __arquivo, base64 }) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: __arquivo });
}

// Percorre o dado trocando fotos por texto e vice-versa.
async function converter(valor, ehAlvo, trocar) {
  if (ehAlvo(valor)) return trocar(valor);
  if (Array.isArray(valor)) return Promise.all(valor.map((v) => converter(v, ehAlvo, trocar)));
  if (valor && typeof valor === 'object') {
    const pares = await Promise.all(Object.entries(valor)
      .map(async ([k, v]) => [k, await converter(v, ehAlvo, trocar)]));
    return Object.fromEntries(pares);
  }
  return valor;
}

async function montarBackup() {
  const dados = await converter(await lerTudo(), (v) => v instanceof Blob, arquivoParaTexto);
  return JSON.stringify({
    app: 'meu-treino',
    versao: 1,
    criadoEm: new Date().toISOString(),
    tema: document.documentElement.dataset.tema,
    dados
  });
}

// Confere o arquivo antes de apagar qualquer coisa. Devolve o conteúdo ou lança um erro.
function conferirBackup(texto) {
  const recusar = () => { throw new Error('arquivo inválido'); };
  const objeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const backup = JSON.parse(texto);
  if (backup?.app !== 'meu-treino' || backup.versao !== 1 || !Array.isArray(backup.dados)) recusar();

  const mapa = new Map();
  for (const par of backup.dados) {
    if (!Array.isArray(par) || typeof par[0] !== 'string' || !objeto(par[1])) recusar();
    const [chave, valor] = par;
    if (!/^(eu|plano|sessao:\d{4}-\d{2}-\d{2}:\d|registro:[a-z0-9-]+:\d{4}-\d{2}-\d{2}|foto:.+)$/.test(chave)) recusar();
    if (chave.startsWith('registro:') && valor.series !== undefined
      && !(Array.isArray(valor.series) && valor.series.every(objeto))) recusar();
    mapa.set(chave, valor);
  }

  const eu = mapa.get('eu');
  if (!eu) recusar();
  const formulario = document.getElementById('questionario');
  for (const campo of ['sexo', 'objetivo', 'experiencia', 'dias', 'minutos', 'rotina', 'divisao']) {
    const opcoes = [...formulario.elements[campo].options].map((o) => o.value).filter(Boolean);
    if (!opcoes.includes(String(eu[campo]))) recusar();
  }
  if (typeof eu.nome !== 'string' || typeof eu.detalhes !== 'string') recusar();
  if (![eu.idade, eu.peso, eu.altura].every(Number.isFinite)) recusar();
  if (!Array.isArray(eu.desconfortos) || !Array.isArray(eu.evitar)) recusar();

  const plano = mapa.get('plano');
  if (plano && !(Array.isArray(plano.treinos) && plano.treinos.every((t) => objeto(t)
    && Array.isArray(t.itens) && t.itens.every((i) => objeto(i) && typeof i.id === 'string')))) recusar();
  return backup;
}

async function restaurar(backup) {
  const dados = await converter(backup.dados,
    (v) => v !== null && typeof v === 'object' && typeof v.__arquivo === 'string', textoParaArquivo);
  await substituirTudo(dados);
  if (backup.tema === 'claro' || backup.tema === 'escuro') {
    try { localStorage.setItem('tema', backup.tema); } catch (e) { /* sem armazenamento */ }
  }
}

// ---------- Botões ----------
const hojeExtenso = (iso) => new Date(iso).toLocaleDateString('pt-BR');

function mostrarUltimoBackup() {
  let data = null;
  try { data = localStorage.getItem('ultimoBackup'); } catch (e) { /* sem armazenamento */ }
  document.getElementById('ultimo-backup').textContent = data
    ? `Último backup: ${hojeExtenso(data)}.`
    : 'Você ainda não fez nenhum backup.';
}

document.getElementById('botao-exportar').addEventListener('click', async () => {
  const estado = document.getElementById('estado-backup');
  try {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([await montarBackup()], { type: 'application/json' }));
    link.download = `treino-backup-${hoje()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    try { localStorage.setItem('ultimoBackup', new Date().toISOString()); } catch (e) { /* sem armazenamento */ }
    mostrarUltimoBackup();
    estado.textContent = 'Arquivo criado. Procure na pasta Downloads e guarde uma cópia fora do celular.';
  } catch (e) {
    console.error(e);
    estado.textContent = 'Não foi possível criar o backup.';
  }
});

const escolherArquivo = document.getElementById('arquivo-backup');
for (const botao of document.querySelectorAll('[data-importar]')) {
  botao.addEventListener('click', () => escolherArquivo.click());
}
escolherArquivo.addEventListener('change', async () => {
  const [arquivo] = escolherArquivo.files;
  escolherArquivo.value = '';
  if (!arquivo) return;
  let backup;
  try {
    backup = conferirBackup(await arquivo.text());
  } catch (e) {
    alert('Esse arquivo não é um backup válido do app. Nada foi alterado.');
    return;
  }
  const quando = hojeExtenso(backup.criadoEm);
  if (perfilAtual && !confirm(`Importar o backup de ${quando}? Os dados que estão no aparelho agora serão substituídos.`)) return;
  try {
    await restaurar(backup);
  } catch (e) {
    console.error(e);
    alert('Não foi possível importar. Seus dados atuais foram mantidos.');
    return;
  }
  location.hash = '';
  location.reload();
});

mostrarUltimoBackup();

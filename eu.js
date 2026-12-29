// ---------- Tela Eu: foto de perfil, galeria, lembrete e edição do treino ----------
const PARTES = {
  frente: ['Corpo de frente', 'Em pé, pés na largura do quadril, braços um pouco afastados do corpo.'],
  lado: ['Corpo de lado', 'De lado para a câmera, braços soltos, olhando para a frente.'],
  costas: ['Costas', 'De costas, braços abertos na altura dos ombros e cotovelos dobrados.'],
  biceps: ['Bíceps', 'De frente, braço na altura do ombro, cotovelo dobrado em 90°, contraindo.'],
  braco: ['Braço (tríceps)', 'De lado, braço esticado para baixo, contraindo.'],
  peito: ['Peito', 'De frente, braços ao lado do corpo, sem encolher os ombros.'],
  abdomen: ['Abdômen', 'De frente, em pé e relaxado, depois de soltar o ar.'],
  pernas: ['Pernas', 'De frente, pés na largura do quadril, peso igual nas duas pernas.']
};
const DICAS_FOTO = [
  'Luz: a mesma todas as vezes, de frente ou um pouco de lado. Evite janela atrás de você.',
  'Distância: celular parado a uns 2 metros, na altura do peito (para braço, cerca de 1 metro).',
  'Compare melhor: mesmo lugar, mesmo horário, mesma roupa de treino e use o temporizador.'
];
const DIAS_DO_LEMBRETE = 30;

const galeria = document.getElementById('galeria');
const editor = document.getElementById('editor');
let parteAtual = 'frente';
let enderecos = []; // endereços temporários das fotos mostradas na galeria

const diaBr = (dia) => dia.split('-').reverse().join('/');
const diasDesde = (dia) => Math.round((new Date(hoje() + 'T12:00') - new Date(dia + 'T12:00')) / 864e5);

function botaoSimples(texto, aoClicar, classe) {
  const b = criar('button', texto, classe);
  b.type = 'button';
  b.addEventListener('click', aoClicar);
  return b;
}

// Diminui a foto antes de guardar, para não encher o aparelho.
async function reduzirFoto(arquivo, lado, quadrada) {
  const original = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  let { width: l, height: a } = original;
  let x = 0;
  let y = 0;
  if (quadrada) {
    const menor = Math.min(l, a);
    x = (l - menor) / 2;
    y = (a - menor) / 2;
    l = a = menor;
  }
  const escala = Math.min(1, lado / Math.max(l, a));
  const tela = document.createElement('canvas');
  tela.width = Math.round(l * escala);
  tela.height = Math.round(a * escala);
  tela.getContext('2d').drawImage(original, x, y, l, a, 0, 0, tela.width, tela.height);
  original.close();
  return new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('foto'))), 'image/jpeg', 0.85));
}

// Abre a câmera ou a galeria do celular e devolve o arquivo escolhido.
function pedirFoto(camera, aoEscolher) {
  const campo = document.createElement('input');
  campo.type = 'file';
  campo.accept = 'image/*';
  if (camera) campo.capture = camera;
  campo.addEventListener('change', async () => {
    if (!campo.files[0]) return;
    try {
      await aoEscolher(campo.files[0]);
    } catch (e) {
      console.error(e);
      alert('Não consegui guardar essa foto. Tente outra imagem.');
    }
  });
  campo.click();
}

// ---------- Foto de perfil ----------
let enderecoPerfil = null;

async function mostrarFotoPerfil() {
  const registro = await lerItem('foto:perfil');
  const img = document.getElementById('foto-perfil');
  if (enderecoPerfil) URL.revokeObjectURL(enderecoPerfil);
  enderecoPerfil = registro ? URL.createObjectURL(registro.imagem) : null;
  img.hidden = !registro;
  if (registro) img.src = enderecoPerfil;
  document.getElementById('sem-foto').hidden = Boolean(registro);
  document.getElementById('nome-perfil').textContent = perfilAtual?.nome ?? '';
}

const trocarFotoPerfil = (camera) => pedirFoto(camera, async (arquivo) => {
  await salvarItem('foto:perfil', { imagem: await reduzirFoto(arquivo, 400, true) });
  await mostrarFotoPerfil();
});
document.getElementById('botao-foto-camera').addEventListener('click', () => trocarFotoPerfil('user'));
document.getElementById('botao-foto-galeria').addEventListener('click', () => trocarFotoPerfil(''));

// ---------- Galeria de progresso ----------
async function lerGaleria() {
  return (await lerFotos()).filter(([chave]) => chave !== 'foto:perfil')
    .map(([chave, foto]) => ({ chave, ...foto }))
    .sort((a, b) => a.chave.localeCompare(b.chave));
}

function imagemDe(foto) {
  const img = document.createElement('img');
  const endereco = URL.createObjectURL(foto.imagem);
  enderecos.push(endereco);
  img.src = endereco;
  img.alt = `${PARTES[foto.parte]?.[0] ?? 'Foto'} em ${diaBr(foto.dia)}`;
  return img;
}

function montarComparacao(fotos) {
  const bloco = criar('div');
  bloco.append(criar('h3', 'Antes e depois'));
  const lados = criar('div', '', 'comparacao');
  for (const [rotulo, inicial] of [['Antes', 0], ['Depois', fotos.length - 1]]) {
    const coluna = criar('label', rotulo);
    const escolha = document.createElement('select');
    escolha.append(...fotos.map((f, i) => new Option(diaBr(f.dia), i, false, i === inicial)));
    const quadro = criar('div');
    const desenhar = () => quadro.replaceChildren(imagemDe(fotos[escolha.value]));
    escolha.addEventListener('change', desenhar);
    desenhar();
    coluna.append(escolha, quadro);
    lados.append(coluna);
  }
  bloco.append(lados);
  return bloco;
}

async function desenharGaleria() {
  const fotos = (await lerGaleria()).filter((f) => f.parte === parteAtual);
  enderecos.forEach(URL.revokeObjectURL);
  enderecos = [];

  const topo = criar('div', '', 'topo');
  topo.append(criar('h2', 'Galeria de progresso'), botaoSimples('Fechar', () => galeria.close()));
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Parte do corpo');
  escolha.append(...Object.entries(PARTES).map(([valor, [nome]]) => new Option(nome, valor, false, valor === parteAtual)));
  escolha.addEventListener('change', () => { parteAtual = escolha.value; desenharGaleria(); });

  const guia = criar('div', '', 'guia-foto');
  const dicas = criar('ul');
  dicas.append(criar('li', `Pose: ${PARTES[parteAtual][1]}`), ...DICAS_FOTO.map((d) => criar('li', d)));
  guia.append(criar('h3', 'Como tirar'), dicas);

  const guardar = (camera) => pedirFoto(camera, async (arquivo) => {
    const imagem = await reduzirFoto(arquivo, 1280, false);
    await salvarItem(`foto:${Date.now()}`, { parte: parteAtual, dia: hoje(), imagem });
    await desenharGaleria();
    await atualizarLembrete();
  });

  const partes = [topo, escolha, guia,
    botaoSimples('Tirar foto', () => guardar('environment'), 'principal'),
    botaoSimples('Escolher da galeria do celular', () => guardar(''), 'largo')];

  if (fotos.length >= 2) partes.push(montarComparacao(fotos));
  if (fotos.length) {
    const grade = criar('div', '', 'fotos');
    for (const foto of [...fotos].reverse()) {
      const item = criar('figure');
      item.append(imagemDe(foto), criar('figcaption', diaBr(foto.dia)),
        botaoSimples('Apagar', async () => {
          if (!confirm(`Apagar a foto de ${diaBr(foto.dia)}? Não dá para desfazer.`)) return;
          await apagarItem(foto.chave);
          await desenharGaleria();
          await atualizarLembrete();
        }));
      grade.append(item);
    }
    partes.push(criar('h3', 'Suas fotos'), grade);
  } else {
    partes.push(criar('p', 'Ainda não há fotos desta parte.', 'suave'));
  }
  partes.push(criar('p', 'As fotos ficam só neste aparelho. Para não perdê-las, exporte o backup.', 'suave'));
  galeria.replaceChildren(...partes);
}

async function abrirGaleria() {
  await desenharGaleria();
  if (!galeria.open) galeria.showModal();
}
document.getElementById('botao-galeria').addEventListener('click', abrirGaleria);
galeria.addEventListener('close', () => {
  enderecos.forEach(URL.revokeObjectURL);
  enderecos = [];
});

// ---------- Lembrete mensal (aparece no Início ao abrir o app) ----------
async function atualizarLembrete() {
  const destino = document.getElementById('lembrete-foto');
  const ultima = (await lerGaleria()).map((f) => f.dia).sort().at(-1);
  let adiado = null;
  try { adiado = localStorage.getItem('lembreteAdiado'); } catch (e) { /* sem armazenamento */ }
  const precisa = (!ultima || diasDesde(ultima) >= DIAS_DO_LEMBRETE)
    && (!adiado || diasDesde(adiado) >= DIAS_DO_LEMBRETE);
  if (!precisa) { destino.replaceChildren(); return; }

  const cartao = criar('div', '', 'cartao lembrete');
  cartao.append(
    criar('h2', ultima ? 'Hora da foto do mês' : 'Registre seu ponto de partida'),
    criar('p', ultima ? `Sua última foto foi em ${diaBr(ultima)}.` : 'Uma foto agora permite comparar depois.'),
    botaoSimples('Abrir galeria', abrirGaleria, 'principal'),
    botaoSimples('Lembrar no mês que vem', () => {
      try { localStorage.setItem('lembreteAdiado', hoje()); } catch (e) { /* sem armazenamento */ }
      destino.replaceChildren();
    }, 'largo'));
  destino.replaceChildren(cartao);
}

async function atualizarEu() {
  try {
    await mostrarFotoPerfil();
    await atualizarLembrete();
  } catch (e) {
    console.error(e);
  }
}

// ---------- Editar treino ----------
let letraEmEdicao = 0;

async function mudarPlano(mudanca) {
  const copia = structuredClone(contexto.plano);
  mudanca(copia.treinos[letraEmEdicao]);
  try {
    await salvarPlano(copia);
  } catch (e) {
    alert('Não foi possível salvar a mudança.');
    return;
  }
  mostrarPlano(copia, contexto.perfil, contexto.exercicios);
  desenharEditor();
}

function desenharEditor() {
  const { plano, perfil, exercicios } = contexto;
  const treino = plano.treinos[letraEmEdicao];
  const porId = new Map(exercicios.map((e) => [e.id, e]));

  const topo = criar('div', '', 'topo');
  topo.append(criar('h2', 'Editar treino'), botaoSimples('Fechar', () => editor.close()));
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Qual treino');
  escolha.append(...plano.treinos.map((t, i) => new Option(`Treino ${t.letra}: ${t.titulo}`, i, false, i === letraEmEdicao)));
  escolha.addEventListener('change', () => { letraEmEdicao = Number(escolha.value); desenharEditor(); });

  const lista = criar('ol', '', 'editor-itens');
  treino.itens.forEach((item, i) => {
    const linha = criar('li');
    const nome = porId.get(item.id)?.nome ?? item.id;
    const ajuste = criar('label', item.minutos !== undefined ? 'Minutos' : 'Séries');
    let campo;
    if (item.minutos !== undefined) {
      campo = document.createElement('input');
      campo.type = 'number';
      campo.min = 1;
      campo.max = 120;
      campo.value = item.minutos;
    } else {
      campo = document.createElement('select');
      campo.append(...[1, 2, 3].map((n) => new Option(n, n, false, n === item.series)));
    }
    campo.addEventListener('change', () => mudarPlano((t) => {
      const valor = Math.round(Number(campo.value));
      if (item.minutos !== undefined) t.itens[i].minutos = Math.min(120, Math.max(1, valor || 1));
      else t.itens[i].series = valor;
    }));
    ajuste.append(campo);

    const mover = (passo) => mudarPlano((t) => {
      [t.itens[i], t.itens[i + passo]] = [t.itens[i + passo], t.itens[i]];
    });
    const subir = botaoSimples('↑', () => mover(-1));
    const descer = botaoSimples('↓', () => mover(1));
    subir.disabled = i === 0;
    descer.disabled = i === treino.itens.length - 1;
    subir.setAttribute('aria-label', `Subir ${nome}`);
    descer.setAttribute('aria-label', `Descer ${nome}`);
    const remover = botaoSimples('Remover', () => {
      if (confirm(`Remover "${nome}" deste treino? Suas cargas anotadas continuam guardadas.`)) {
        mudarPlano((t) => t.itens.splice(i, 1));
      }
    });
    remover.disabled = treino.itens.length === 1;
    const botoes = criar('div', '', 'botoes-item');
    botoes.append(subir, descer, remover);
    linha.append(criar('strong', nome), ajuste, botoes);
    lista.append(linha);
  });

  // Adicionar: só mostra o que respeita os desconfortos marcados.
  const novo = document.createElement('select');
  novo.setAttribute('aria-label', 'Adicionar exercício');
  novo.append(new Option('Escolha um exercício', ''));
  const usados = new Set(treino.itens.map((i) => i.id));
  for (const [grupo, titulo] of Object.entries(GRUPOS)) {
    const doGrupo = exercicios.filter((e) => e.g === grupo && !e.soBanco && !usados.has(e.id) && permitido(perfil, e));
    if (!doGrupo.length) continue;
    const bloco = document.createElement('optgroup');
    bloco.label = titulo;
    bloco.append(...doGrupo.map((e) => new Option(e.nome, e.id)));
    novo.append(bloco);
  }
  novo.addEventListener('change', () => {
    const e = porId.get(novo.value);
    if (!e) return;
    const { series, cardio } = volume(perfil);
    mudarPlano((t) => t.itens.push(e.g === 'cardio'
      ? { id: e.id, minutos: cardio || 10 }
      : { id: e.id, series, ...prescricao(perfil, e) }));
  });

  editor.replaceChildren(topo, escolha, lista, criar('h3', 'Adicionar exercício'), novo);
}

document.getElementById('botao-editar-treino').addEventListener('click', () => {
  if (!contexto) return;
  letraEmEdicao = Math.min(letraEmEdicao, contexto.plano.treinos.length - 1);
  desenharEditor();
  editor.showModal();
});

// ---------- Refazer ficha ----------
document.getElementById('botao-refazer-ficha').addEventListener('click', async () => {
  if (!confirm('Montar os treinos de novo a partir das suas respostas? Suas trocas, edições e o treino personalizado serão desfeitos. As cargas anotadas continuam guardadas.')) return;
  await atualizarTreinos(perfilAtual, true);
  location.hash = 'inicio';
  if (conta.ler()) montarComIA(true);
});

// App reaberto em outro dia sem fechar: atualiza as missões e o lembrete.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !perfilAtual) return;
  atualizarProgresso();
  atualizarLembrete().catch(console.error);
});

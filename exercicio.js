// ---------- Tela do exercício (abre por baixo, sobre o Início) ----------
const janela = document.getElementById('exercicio');
let contexto = null; // { plano, perfil, exercicios } do que está na tela Início
let aberto = null;   // { treino, posicao } do exercício aberto
let relogio = null;

const porIdAtual = (id) => contexto.exercicios.find((e) => e.id === id);

// Data de hoje no horário do aparelho, no formato 2026-12-31.
function hoje() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

async function abrirExercicio(treino, posicao) {
  aberto = { treino, posicao };
  await desenharExercicio();
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

async function desenharExercicio() {
  pararDescanso();
  const item = contexto.plano.treinos[aberto.treino].itens[aberto.posicao];
  const exercicio = porIdAtual(item.id);

  const topo = criar('div', '', 'topo');
  const fechar = criar('button', 'Fechar');
  fechar.type = 'button';
  fechar.addEventListener('click', () => janela.close());
  topo.append(criar('h2', exercicio.nome), fechar);

  let imagem = criar('div', 'Sem imagem. Veja o vídeo.', 'sem-imagem');
  if (exercicio.imagem) {
    imagem = criar('figure', '', 'ilustracao');
    const quadros = criar('div');
    exercicio.imagem.forEach((caminho, i) => {
      const img = document.createElement('img');
      img.src = caminho;
      img.alt = `${exercicio.nome}: ${i ? 'fim' : 'início'} do movimento`;
      quadros.append(img);
    });
    const legenda = criar('figcaption', 'Desenho ilustrativo; seu aparelho pode ser diferente. ', 'suave');
    const credito = criar('a', 'Exercise data by RepDB (repdb.co)');
    credito.href = 'https://repdb.co';
    credito.target = '_blank';
    credito.rel = 'noopener';
    legenda.append(credito);
    imagem.append(quadros, legenda);
  }
  const video = criar('a', 'Ver vídeo no YouTube', 'botao');
  video.href = 'https://www.youtube.com/results?search_query='
    + encodeURIComponent(`como fazer ${exercicio.nome} execução`);
  video.target = '_blank';
  video.rel = 'noopener';

  const meta = criar('p', item.minutos
    ? `Meta: ${item.minutos} minutos`
    : `Meta: ${item.series} séries de ${item.reps} · descanso ${item.descanso} s`, 'suave');

  const partes = [topo, imagem, video, meta];
  if (exercicio.nota) partes.push(criar('p', exercicio.nota, 'suave'));
  try {
    partes.push(...await montarRegistro(item));
  } catch (e) {
    console.error(e);
    partes.push(criar('p', 'Não consegui abrir seus registros. Feche e abra o app.', 'aviso'));
  }
  if (!item.minutos) partes.push(montarDescanso(item.descanso));
  partes.push(...montarSubstituir());
  janela.replaceChildren(...partes);
}

// ---------- Registro de carga e repetições ----------
function campo(rotulo, valor, anterior, inteiro) {
  const caixa = criar('label', rotulo);
  const entrada = document.createElement('input');
  entrada.inputMode = inteiro ? 'numeric' : 'decimal';
  entrada.autocomplete = 'off';
  entrada.maxLength = 6;
  entrada.value = valor ?? '';
  entrada.placeholder = anterior ?? '';
  caixa.append(entrada);
  return { caixa, entrada };
}

async function montarRegistro(item) {
  const dia = hoje();
  const registro = await lerRegistro(item.id, dia);
  const anterior = await ultimoRegistro(item.id, dia);
  const salvo = criar('p', '', 'suave');
  salvo.setAttribute('role', 'status');
  const gravar = async (dados) => {
    try {
      await salvarRegistro(item.id, dia, dados);
      // Sem repetições a série não entra na Progressão: avisa na hora.
      salvo.textContent = dados.series?.some((s) => s.carga && !s.reps)
        ? `Salvo. Para contar na Progressão, preencha ${item.id === 'prancha' ? 'os segundos' : 'as repetições'}.`
        : 'Salvo.';
    } catch (e) {
      salvo.textContent = 'Não foi possível salvar.';
    }
  };

  if (item.minutos) {
    const tempo = campo('Minutos feitos hoje', registro?.minutos, anterior?.dados.minutos, true);
    tempo.entrada.addEventListener('input', () => gravar({ minutos: tempo.entrada.value.trim() }));
    return [tempo.caixa, salvo];
  }

  const segundos = item.id === 'prancha';
  const linhas = [0, 1, 2].map((i) => {
    const linha = criar('div', '', 'serie');
    const extra = i + 1 > item.series ? ' (opcional)' : '';
    const carga = campo('Carga (kg)', registro?.series[i]?.carga, anterior?.dados.series[i]?.carga, false);
    const reps = campo(segundos ? 'Segundos' : 'Repetições', registro?.series[i]?.reps, anterior?.dados.series[i]?.reps, true);
    linha.append(criar('strong', `Série ${i + 1}${extra}`), carga.caixa, reps.caixa);
    return { linha, carga: carga.entrada, reps: reps.entrada };
  });
  for (const l of linhas) {
    l.linha.addEventListener('input', () => gravar({
      series: linhas.map((s) => ({ carga: s.carga.value.trim(), reps: s.reps.value.trim() }))
    }));
  }
  const partes = linhas.map((l) => l.linha);
  if (anterior) {
    const [a, m, d] = anterior.dia.split('-');
    partes.unshift(criar('p', `Os números apagados são da última vez (${d}/${m}/${a}).`, 'suave'));
  }
  return [...partes, salvo];
}

// ---------- Cronômetro de descanso (opcional) ----------
function pararDescanso() {
  clearInterval(relogio);
  relogio = null;
}

function montarDescanso(segundos) {
  const botao = criar('button', `Iniciar descanso (${segundos} s)`);
  botao.type = 'button';
  botao.addEventListener('click', () => {
    if (relogio) {
      pararDescanso();
      botao.textContent = `Iniciar descanso (${segundos} s)`;
      return;
    }
    // Conta pela hora do fim: continua certo mesmo com a tela apagada.
    const fim = Date.now() + segundos * 1000;
    const contar = () => {
      const falta = Math.ceil((fim - Date.now()) / 1000);
      if (falta > 0) { botao.textContent = `Descansando: ${falta} s (tocar para parar)`; return; }
      pararDescanso();
      botao.textContent = 'Descanso acabou! Iniciar de novo';
      navigator.vibrate?.([300, 150, 300]);
    };
    relogio = setInterval(contar, 250);
    contar();
  });
  return botao;
}

// ---------- Substituir ----------
const MOTIVOS = [
  ['gosto', 'Não gosto deste exercício'],
  ['pesado', 'Está muito pesado'],
  ['dificil', 'É muito difícil de fazer'],
  ['dor', 'Desconforto ou lesão'],
  ['livre', 'Quero fazer com peso livre'],
  ['maquina', 'Quero fazer na máquina ou polia']
];

// Opções para um motivo de troca. Trocar não exige desconforto nenhum.
function opcoesDeTroca(motivo, articulacoes, perfil, exercicios, id, jaNoTreino) {
  const comDor = { ...perfil, desconfortos: [...perfil.desconfortos, ...articulacoes] };
  const niveis = substitutos(comDor, exercicios, id, jaNoTreino);
  const facilidade = { maquina: 0, polia: 1, livre: 2, cardio: 0 };
  const ajustar = (lista) => {
    if (motivo === 'livre') return lista.filter((e) => e.tipo === 'livre');
    if (motivo === 'maquina') return lista.filter((e) => e.tipo === 'maquina' || e.tipo === 'polia');
    if (motivo === 'pesado' || motivo === 'dificil') {
      // Primeiro as versões guiadas, sem os movimentos mais técnicos.
      return lista.filter((e) => !TECNICOS.includes(e.id)).sort((a, b) => facilidade[a.tipo] - facilidade[b.tipo]);
    }
    return lista;
  };
  const porTitulo = (lista, titulo) => lista.map((e) => ({ e, titulo }));
  const atual = exercicios.find((e) => e.id === id);
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  const possiveis = exercicios.filter((e) => e.id !== id && !jaNoTreino.includes(e.id)
    && e.status !== 'a_confirmar' && permitido(comDor, e) && !(cuidado && TECNICOS.includes(e.id)));
  const jaListados = new Set([...niveis.iguais, ...niveis.proximos]);
  const doMusculo = possiveis.filter((e) => e.g === atual.g && !jaListados.has(e));

  const opcoes = [
    ...porTitulo(ajustar(niveis.iguais), 'Mesmo movimento'),
    ...porTitulo(ajustar(niveis.proximos), 'Mesmo músculo, movimento diferente'),
    ...porTitulo(ajustar(doMusculo), 'Outros do mesmo músculo')
  ];
  if (opcoes.length) return opcoes;

  // A lista nunca fica vazia: primeiro abre mão do tipo pedido...
  const outroTipo = [...jaListados, ...doMusculo].filter((e) => permitido(comDor, e));
  if (outroTipo.length) return porTitulo(outroTipo, 'Não há desse tipo, mas estes servem');
  // ...e, se o músculo todo está fora, oferece outros que não usam a parte marcada.
  return porTitulo(possiveis.filter((e) => e.g !== 'cardio'), 'Outro músculo (nenhum deste serve agora)');
}

function montarSubstituir() {
  const botao = criar('button', 'Substituir exercício', 'principal');
  botao.type = 'button';
  const painel = criar('div', '', 'substitutos');
  painel.hidden = true;

  const treino = contexto.plano.treinos[aberto.treino];
  const item = treino.itens[aberto.posicao];
  const atual = porIdAtual(item.id);
  const extra = criar('div', '', 'substitutos');  // dica ou escolha da articulação
  const lista = criar('div', '', 'substitutos');
  const doresMarcadas = new Set();
  let motivo = null;

  const desenhar = (quantas) => {
    const todas = opcoesDeTroca(motivo, [...doresMarcadas], contexto.perfil, contexto.exercicios,
      item.id, treino.itens.map((i) => i.id));
    const partes = [];
    let anterior = '';
    for (const { e, titulo } of todas.slice(0, quantas)) {
      if (titulo !== anterior) partes.push(criar('h3', titulo));
      anterior = titulo;
      const escolha = criar('button', e.nome);
      escolha.type = 'button';
      escolha.addEventListener('click', () => trocar(e.id));
      partes.push(escolha);
    }
    if (quantas < todas.length) {
      const mais = criar('button', `Ver todas as opções (${todas.length})`, 'ver-todas');
      mais.type = 'button';
      mais.addEventListener('click', () => desenhar(todas.length));
      partes.push(mais);
    }
    if (!todas.length) {
      partes.push(criar('p', motivo === 'dor'
        ? 'Nenhum exercício deste músculo poupa essa parte do corpo. Pule este por hoje e converse com um professor.'
        : 'Não encontrei opção desse tipo para este exercício. Escolha outro motivo.', 'aviso'));
    }
    lista.replaceChildren(...partes);
  };

  const escolherMotivo = (novo) => {
    motivo = novo;
    doresMarcadas.clear();
    for (const b of motivos.children) b.setAttribute('aria-pressed', String(b.dataset.motivo === novo));
    extra.replaceChildren();
    lista.replaceChildren();
    if (novo === 'pesado') extra.append(criar('p', 'Antes de trocar, você também pode só diminuir a carga.', 'suave'));
    if (novo === 'dificil') extra.append(criar('p', 'Se quiser manter este, peça a um professor para mostrar a execução.', 'suave'));
    if (novo !== 'dor') {
      desenhar(3);
      // Sobe os motivos para as opÃ§Ãµes aparecerem na tela.
      motivos.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }

    // Com dor, primeiro pergunta onde; as opções poupam essa parte do corpo.
    extra.append(criar('p', 'Onde incomoda?'), ...Object.entries(ARTICULACOES).map(([valor, rotulo]) => {
      const caixa = criarCaixa('dor-agora', valor, rotulo);
      caixa.querySelector('input').addEventListener('change', (ev) => {
        if (ev.target.checked) doresMarcadas.add(valor); else doresMarcadas.delete(valor);
        if (!doresMarcadas.size) { lista.replaceChildren(); return; }
        desenhar(3);
        lista.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      return caixa;
    }), criar('p', 'Dor forte ou que persiste precisa ser avaliada por um profissional de saúde.', 'aviso'));
    extra.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const motivos = criar('div', '', 'substitutos motivos');
  motivos.append(...MOTIVOS
    .filter(([valor]) => atual.g !== 'cardio' || !['livre', 'maquina'].includes(valor))
    .map(([valor, rotulo]) => {
      const b = criar('button', rotulo);
      b.type = 'button';
      b.dataset.motivo = valor;
      b.addEventListener('click', () => escolherMotivo(valor));
      return b;
    }));
  painel.append(criar('h3', 'Por que quer trocar?'), motivos, extra, lista);

  botao.addEventListener('click', () => {
    painel.hidden = !painel.hidden;
    if (!painel.hidden) painel.scrollIntoView({ block: 'nearest' });
  });
  return [botao, painel];
}

async function trocar(novoId) {
  const item = contexto.plano.treinos[aberto.treino].itens[aberto.posicao];
  const antigo = item.id;
  item.id = novoId;
  try {
    await salvarPlano(contexto.plano);
  } catch (e) {
    item.id = antigo;
    alert('Não foi possível salvar a troca.');
    return;
  }
  mostrarPlano(contexto.plano, contexto.perfil, contexto.exercicios);
  await desenharExercicio();
  janela.scrollTop = 0;
}

janela.addEventListener('close', pararDescanso);
// Toque fora da janela fecha.
janela.addEventListener('click', (evento) => {
  if (evento.target === janela && evento.clientY < janela.getBoundingClientRect().top) janela.close();
});

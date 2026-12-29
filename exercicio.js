// ---------- Tela do exercício (abre por baixo, sobre o Início) ----------
const janela = document.getElementById('exercicio');
let contexto = null; // { plano, perfil, exercicios } do que está na tela Início
let aberto = null;   // { treino, posicao } do exercício aberto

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
  const item = contexto.plano.treinos[aberto.treino].itens[aberto.posicao];
  const exercicio = porIdAtual(item.id);

  const topo = criar('div', '', 'topo');
  const fechar = criar('button', 'Fechar');
  fechar.type = 'button';
  fechar.addEventListener('click', () => janela.close());
  topo.append(criar('h2', exercicio.nome), fechar);

  const imagem = montarImagem(exercicio);
  const video = linkDeVideo(exercicio);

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
  partes.push(...montarSubstituir());
  janela.replaceChildren(...partes);
}

// Desenho e vídeo: usados aqui e na lista de todos os exercícios.
function montarImagem(exercicio) {
  if (!exercicio.imagem) return criar('div', 'Sem imagem. Veja o vídeo.', 'sem-imagem');
  const figura = criar('figure', '', 'ilustracao');
  const quadros = criar('div');
  exercicio.imagem.forEach((caminho, i) => {
    const img = document.createElement('img');
    img.src = caminho;
    img.alt = `${exercicio.nome}: ${i ? 'fim' : 'início'} do movimento`;
    quadros.append(img);
  });
  const legenda = criar('figcaption', exercicio.imagemAproximada
    ? 'Desenho aproximado: mostra um movimento parecido. Confira no vídeo. '
    : 'Desenho ilustrativo; seu aparelho pode ser diferente. ', 'suave');
  const credito = criar('a', 'Exercise data by RepDB (repdb.co)');
  credito.href = 'https://repdb.co';
  credito.target = '_blank';
  credito.rel = 'noopener';
  legenda.append(credito);
  figura.append(quadros, legenda);
  return figura;
}

function linkDeVideo(exercicio) {
  const video = criar('a', 'Ver vídeo no YouTube', 'botao');
  video.href = 'https://www.youtube.com/results?search_query='
    + encodeURIComponent(`como fazer ${exercicio.nome} execução`);
  video.target = '_blank';
  video.rel = 'noopener';
  return video;
}

// ---------- Registro: uma série de cada vez ----------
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

function botaoDe(texto, aoClicar, classe) {
  const b = criar('button', texto, classe);
  b.type = 'button';
  b.addEventListener('click', aoClicar);
  return b;
}

async function montarRegistro(item) {
  const dia = hoje();
  const registro = await lerRegistro(item.id, dia);
  const anterior = await ultimoRegistro(item.id, dia);
  const dados = registro ? structuredClone(registro) : {};
  const area = criar('div', '', 'registro');
  const aviso = criar('p', '', 'suave');
  aviso.setAttribute('role', 'status');
  const gravar = async () => {
    // Hora da primeira série: no duelo só vale o que foi feito depois de começar.
    if (!dados.quando && dados.series?.some((s) => s.reps)) dados.quando = new Date().toISOString();
    try {
      await salvarRegistro(item.id, dia, dados);
      return true;
    } catch (e) {
      aviso.textContent = 'Não foi possível salvar.';
      return false;
    }
  };

  const fim = () => [criar('p', '✓ Exercício concluído', 'concluido'),
    botaoDe(item.avulso ? 'Fechar' : 'Ir para o próximo exercício', seguirParaProximo, 'largo')];

  // Cardio: só os minutos e o botão de finalizar.
  if (item.minutos) {
    const tempo = campo('Minutos feitos hoje', dados.minutos, anterior?.dados.minutos ?? item.minutos, true);
    tempo.entrada.addEventListener('input', () => { dados.minutos = tempo.entrada.value.trim(); gravar(); });
    const desenhar = () => area.replaceChildren(tempo.caixa, aviso, ...(dados.concluido ? fim() : [
      botaoDe('Finalizar exercício', async () => {
        if (!paraNumero(dados.minutos)) { aviso.textContent = 'Escreva quantos minutos você fez.'; return; }
        dados.concluido = true;
        if (!await gravar()) return;
        desenhar();
        await seguirParaProximo();
      }, 'principal')]));
    desenhar();
    return [area];
  }

  const total = item.series;
  const segundos = EM_SEGUNDOS.includes(item.id);
  dados.series = Array.from({ length: Math.max(total, dados.series?.length ?? 0) },
    (_, i) => ({ carga: '', reps: '', ...dados.series?.[i] }));
  // Registros antigos não guardavam quantas séries foram finalizadas.
  if (dados.feitas === undefined) {
    const falta = dados.series.findIndex((s) => !s.reps);
    dados.feitas = falta < 0 ? dados.series.length : falta;
  }
  let editando = null;
  const resumo = (s) => `${s.carga ? `${s.carga} kg × ` : ''}${s.reps || '–'}${segundos ? ' s' : ' reps'}`;

  const cartaoDaSerie = (i) => {
    const serie = dados.series[i];
    const cartao = criar('div', '', 'serie atual');
    const carga = campo('Carga (kg)', serie.carga,
      anterior?.dados.series?.[i]?.carga ?? dados.series[i - 1]?.carga, false);
    const reps = campo(segundos ? 'Segundos' : 'Repetições', serie.reps, anterior?.dados.series?.[i]?.reps, true);
    cartao.addEventListener('input', () => {
      serie.carga = carga.entrada.value.trim();
      serie.reps = reps.entrada.value.trim();
      aviso.textContent = '';
      gravar();
    });
    const corrigindo = editando !== null;
    const ultima = i === total - 1;
    const texto = corrigindo ? 'Salvar série' : ultima ? 'Finalizar exercício' : 'Finalizar série';
    cartao.append(criar('strong', `Série ${i + 1} de ${total}`), carga.caixa, reps.caixa,
      botaoDe(texto, async () => {
        if (!paraNumero(serie.reps)) {
          aviso.textContent = `Preencha ${segundos ? 'os segundos' : 'as repetições'} para finalizar.`;
          reps.entrada.focus();
          return;
        }
        if (corrigindo) {
          editando = null;
          if (await gravar()) desenhar();
          return;
        }
        dados.feitas = i + 1;
        if (ultima) dados.concluido = true;
        if (!await gravar()) return;
        desenhar();
        if (ultima) { await seguirParaProximo(); return; }
        await descansar(item.descanso, `Série ${i + 2} de ${total}`);
        area.querySelector('.atual')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 'principal'));
    return cartao;
  };

  const desenhar = () => {
    const atual = editando ?? (dados.concluido ? null : Math.min(dados.feitas, total - 1));
    const partes = [];
    for (let i = 0; i < total; i++) {
      const serie = dados.series[i];
      if (i === atual) partes.push(cartaoDaSerie(i));
      else if (i < dados.feitas) {
        // Tocar numa série pronta permite corrigir o número.
        partes.push(botaoDe(`✓ Série ${i + 1} · ${resumo(serie)}`, () => { editando = i; desenhar(); }, 'serie-feita'));
      } else partes.push(criar('p', `Série ${i + 1}`, 'serie-espera'));
    }
    area.replaceChildren(...partes, aviso, ...(dados.concluido ? fim() : []));
  };
  desenhar();

  if (anterior) {
    const [a, m, d] = anterior.dia.split('-');
    return [criar('p', `Os números apagados são da última vez (${d}/${m}/${a}).`, 'suave'), area];
  }
  return [area];
}

// ---------- Substituir ----------
// Mostra direto os exercícios mais parecidos, do mais para o menos similar.
// Os desconfortos marcados nas respostas continuam sendo respeitados.
function opcoesDeTroca(perfil, exercicios, id, jaNoTreino) {
  const porTitulo = (lista, titulo) => lista.map((e) => ({ e, titulo }));
  const { iguais, proximos } = substitutos(perfil, exercicios, id, jaNoTreino);
  const atual = exercicios.find((e) => e.id === id);
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  const possiveis = exercicios.filter((e) => e.id !== id && !jaNoTreino.includes(e.id) && !e.soBanco
    && e.status !== 'a_confirmar' && permitido(perfil, e) && !(cuidado && ehTecnico(e)));
  const doMusculo = possiveis.filter((e) => e.g === atual.g && !iguais.includes(e) && !proximos.includes(e));

  const opcoes = [
    ...porTitulo(iguais, 'Mais parecidos'),
    ...porTitulo(proximos, 'Mesmo músculo, movimento diferente'),
    ...porTitulo(doMusculo, 'Outros do mesmo músculo')
  ];
  if (opcoes.length) return opcoes;
  // A lista nunca fica vazia: se o músculo todo está fora, oferece outros.
  return porTitulo(possiveis.filter((e) => e.g !== 'cardio'), 'Outro músculo (nenhum deste serve agora)');
}

function montarSubstituir() {
  const botao = criar('button', 'Substituir exercício', 'principal');
  botao.type = 'button';
  const lista = criar('div', '', 'substitutos');
  lista.hidden = true;

  const treino = contexto.plano.treinos[aberto.treino];
  const item = treino.itens[aberto.posicao];

  let ia = null;
  const desenhar = (quantas) => {
    const todas = opcoesDeTroca(contexto.perfil, contexto.exercicios, item.id, treino.itens.map((i) => i.id));
    if (todas.length && !item.minutos) ia ??= sugestoesDaIA(treino, item, todas);
    const partes = ia ? [ia] : [];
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
    if (!todas.length) partes.push(criar('p', 'Não há opção para este exercício agora.', 'aviso'));
    lista.replaceChildren(...partes);
  };

  botao.addEventListener('click', () => {
    lista.hidden = !lista.hidden;
    if (lista.hidden) return;
    desenhar(6);
    // Sobe o botão para as opções aparecerem na tela.
    botao.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  return [botao, lista];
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

// Toque fora da janela fecha.
janela.addEventListener('click', (evento) => {
  if (evento.target === janela && evento.clientY < janela.getBoundingClientRect().top) janela.close();
});

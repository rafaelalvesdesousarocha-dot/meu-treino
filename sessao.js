// ---------- Treino em andamento: tela do treino, descanso e finalização ----------
let treinoAberto = Number(sessionStorage.getItem('treinoAberto')) || 0;

function abrirTreino(indice) {
  treinoAberto = indice;
  sessionStorage.setItem('treinoAberto', indice);
  if (location.hash === '#treino') desenharTreino();
  else location.hash = 'treino';
}

// Quais exercícios deste treino já foram finalizados hoje.
async function situacaoDoTreino(treino) {
  const dia = hoje();
  const registros = await Promise.all(treino.itens.map((i) => lerRegistro(i.id, dia)));
  return registros.map((r) => ({ feito: Boolean(r?.concluido), series: r?.feitas ?? 0 }));
}

const chaveSessao = (indice) => `sessao:${hoje()}:${indice}`;

let pedidoDeTela = 0;
async function desenharTreino() {
  if (!contexto) return;
  const pedido = ++pedidoDeTela;
  const indice = Math.min(treinoAberto, contexto.plano.treinos.length - 1);
  const treino = contexto.plano.treinos[indice];
  const porId = new Map(contexto.exercicios.map((e) => [e.id, e]));
  const situacao = await situacaoDoTreino(treino);
  const finalizado = await lerItem(chaveSessao(indice));
  if (pedido !== pedidoDeTela) return; // chegou um desenho mais novo

  if (location.hash === '#treino') document.getElementById('titulo').textContent = `Treino ${treino.letra}`;
  const feitos = situacao.filter((s) => s.feito).length;

  const voltar = criar('a', '‹ Início', 'voltar');
  voltar.href = '#inicio';

  const resumo = criar('div', '', 'cartao heroi');
  const progresso = barra(feitos, treino.itens.length, 'Exercícios concluídos');
  resumo.append(
    criar('h2', treino.titulo.charAt(0).toUpperCase() + treino.titulo.slice(1)),
    criar('p', `${feitos} de ${treino.itens.length} exercícios concluídos`, 'suave'),
    progresso);
  if (finalizado) resumo.append(criar('p', '✓ Treino finalizado hoje', 'patente'));

  const lista = criar('ol', '', 'cartao lista-treino');
  lista.append(...treino.itens.map((item, posicao) => {
    const { feito, series } = situacao[posicao];
    const linha = criar('li');
    const botao = criar('button', '', feito ? 'item feito' : 'item');
    botao.type = 'button';
    botao.addEventListener('click', () => abrirExercicio(indice, posicao));
    let detalhe = item.minutos ? `${item.minutos} minutos` : `${item.series} séries de ${item.reps} · descanso ${item.descanso} s`;
    if (feito) detalhe = '✓ Concluído';
    else if (series) detalhe = `Em andamento: ${series} de ${item.series} séries`;
    botao.append(miniatura(porId.get(item.id)),
      criar('span', porId.get(item.id)?.nome ?? item.id, 'nome'),
      criar('small', detalhe, 'suave'));
    linha.append(botao);
    return linha;
  }));

  const partes = [voltar, resumo];
  if (treino.incompleto) {
    partes.push(criar('p', treino.completado
      ? 'Faltaram opções dos músculos deste dia que respeitem o que você marcou, então ele foi completado com outros. Converse com um professor.'
      : 'Este treino ficou menor porque faltaram opções que respeitem o que você marcou. Converse com um professor.', 'aviso'));
  }
  const finalizar = criar('button', finalizado ? 'Finalizar de novo' : 'Finalizar treino', 'principal');
  finalizar.type = 'button';
  finalizar.addEventListener('click', () => finalizarTreino(indice));
  partes.push(lista, finalizar);
  document.getElementById('tela-treino').replaceChildren(...partes);
}

async function finalizarTreino(indice) {
  const treino = contexto.plano.treinos[indice];
  const situacao = await situacaoDoTreino(treino);
  const feitos = situacao.filter((s) => s.feito).length;
  const series = situacao.reduce((t, s) => t + s.series, 0);
  const faltam = treino.itens.length - feitos;
  if (faltam && !confirm(`Faltam ${faltam} exercício(s). Finalizar o treino mesmo assim?`)) return;
  try {
    // Guarda a hora da primeira finalização: nos grupos só conta o que foi feito depois de entrar.
    const anterior = await lerItem(chaveSessao(indice));
    const quando = anterior ? anterior.quando : new Date().toISOString();
    await salvarItem(chaveSessao(indice), { letra: treino.letra, feitos, total: treino.itens.length, series, quando });
  } catch (e) {
    alert('Não foi possível salvar o treino.');
    return;
  }

  const janelaFim = document.getElementById('fim-treino');
  const numeros = criar('div', '', 'numeros');
  for (const [valor, rotulo] of [[`${feitos}/${treino.itens.length}`, 'exercícios'], [series, 'séries']]) {
    const caixa = criar('div');
    caixa.append(criar('strong', String(valor)), criar('span', rotulo));
    numeros.append(caixa);
  }
  const ok = criar('button', 'Voltar ao início', 'principal');
  ok.type = 'button';
  ok.addEventListener('click', () => { janelaFim.close(); location.hash = 'inicio'; });
  janelaFim.replaceChildren(criar('div', '🏆', 'trofeu'), criar('h2', `Treino ${treino.letra} finalizado!`),
    criar('p', faltam ? 'Fez o que deu hoje. Isso conta!' : 'Treino completo. Mandou bem!', 'suave'), numeros, ok);
  janelaFim.showModal();
  desenharTreino();
  marcarCartoes();
  enviarTreinos(); // XP dos grupos
}

// Mostra nos cartões do Início o que já foi feito hoje.
async function marcarCartoes() {
  if (!contexto) return;
  const cartoes = [...document.querySelectorAll('#lista-treinos .treino')];
  for (const [indice, treino] of contexto.plano.treinos.entries()) {
    const situacao = await situacaoDoTreino(treino);
    const finalizado = await lerItem(chaveSessao(indice));
    const feitos = situacao.filter((s) => s.feito).length;
    const texto = cartoes[indice]?.querySelector('.suave');
    if (!texto) continue;
    if (finalizado) texto.textContent = '✓ Finalizado hoje';
    else if (feitos) texto.textContent = `${feitos} de ${treino.itens.length} concluídos`;
    else texto.textContent = `${treino.itens.length} exercícios`;
  }
}

// Contagem regressiva em tela própria. Termina quando zera ou quando a pessoa pula.
function descansar(segundos, proximo) {
  const tela = document.getElementById('descanso');
  const NS = 'http://www.w3.org/2000/svg';
  const RAIO = 90;
  const VOLTA = 2 * Math.PI * RAIO;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('class', 'anel');
  const circulo = (classe) => {
    const c = document.createElementNS(NS, 'circle');
    for (const [k, v] of Object.entries({ cx: 100, cy: 100, r: RAIO, class: classe })) c.setAttribute(k, v);
    return c;
  };
  const arco = circulo('arco');
  arco.style.strokeDasharray = VOLTA;
  svg.append(circulo('trilho'), arco);

  const numero = criar('strong', '', 'contagem');
  numero.setAttribute('role', 'timer');
  const relogioDe = criar('div', '', 'relogio');
  relogioDe.append(svg, numero);

  let total = segundos;
  let fim = Date.now() + segundos * 1000; // pela hora do fim: certo mesmo com a tela apagada
  const botoes = criar('div', '', 'opcoes');
  const mais = criar('button', '+15 s');
  const pular = criar('button', 'Pular', 'principal sem-margem');
  mais.type = pular.type = 'button';
  botoes.append(mais, pular);
  tela.replaceChildren(criar('p', 'Descanso', 'patente'), relogioDe,
    criar('p', 'A seguir', 'suave'), criar('h2', proximo), botoes);

  return new Promise((pronto) => {
    let trava = null; // mantém a tela do celular ligada durante a contagem
    navigator.wakeLock?.request('screen').then((t) => { trava = t; if (!tela.open) t.release(); }).catch(() => {});
    const contar = () => {
      const falta = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
      numero.textContent = falta >= 60 ? `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}` : String(falta);
      arco.style.strokeDashoffset = VOLTA * (1 - falta / total);
      if (!falta) {
        navigator.vibrate?.([300, 150, 300]);
        tela.close();
      }
    };
    const relogio = setInterval(contar, 250);
    mais.addEventListener('click', () => { fim += 15000; total += 15; contar(); });
    pular.addEventListener('click', () => tela.close());
    tela.addEventListener('close', () => {
      clearInterval(relogio);
      trava?.release().catch(() => {});
      pronto();
    }, { once: true });
    tela.showModal();
    contar();
  });
}

// Depois de finalizar um exercício: descansa e abre o próximo que falta.
async function seguirParaProximo() {
  if (!aberto) { janela.close(); return; } // anotação do duelo, fora do treino
  const { treino: indice, posicao } = aberto;
  const itens = contexto.plano.treinos[indice].itens;
  const situacao = await situacaoDoTreino(contexto.plano.treinos[indice]);
  const ordem = itens.map((_, i) => (posicao + 1 + i) % itens.length);
  const alvo = ordem.find((i) => i !== posicao && !situacao[i].feito);
  if (alvo === undefined) {
    janela.close(); // tudo feito: volta para a lista, onde está o "Finalizar treino"
    return;
  }
  await descansar(itens[posicao].descanso ?? 60, porIdAtual(itens[alvo].id).nome);
  if (janela.open) await abrirExercicio(indice, alvo);
}

const atualizarSessao = () => {
  if (location.hash === '#treino') desenharTreino();
  marcarCartoes();
};
addEventListener('hashchange', atualizarSessao);
document.getElementById('exercicio').addEventListener('close', atualizarSessao);

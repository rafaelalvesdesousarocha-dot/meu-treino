// ---------- Grupo específico: Duelo de força ----------
// Cada pessoa escolhe um exercício e todo mundo disputa todos, pela força estimada.

// Força estimada: quanto a pessoa levantaria uma vez só (fórmula de Epley).
const forcaDaSerie = (carga, reps) => (carga ? Math.round(carga * (1 + Math.min(reps, 30) / 30) * 10) / 10 : 0);

const textoForca = (valor) => `${textoNumero(Math.round(valor))} kg`;

// Resultado de uma pessoa em um exercício, para mostrar na tela.
function textoResultado(r, id) {
  return r.forca
    ? `força ${textoForca(r.forca)} (${textoNumero(r.carga)} kg × ${r.reps})`
    : `${r.maxReps} ${EM_SEGUNDOS.includes(id) ? 's' : 'reps'}`;
}

// ---------- Cartão na tela Início ----------
function lerDuelosGuardados() {
  try { return JSON.parse(localStorage.getItem('duelos')) ?? []; } catch (e) { return []; }
}

const duelosValendo = () => lerDuelosGuardados()
  .filter((d) => d.comecou_em && diaDoDesafio(d) <= d.desafio_dias);

const exerciciosEmDuelo = () => [...new Set(duelosValendo().flatMap((d) => d.exercicios))];

async function desenharCartaoDeDuelo() {
  const destino = document.getElementById('cartao-duelo');
  const duelos = conta.ler() ? duelosValendo() : [];
  if (!duelos.length) { destino.replaceChildren(); return; }
  const exercicios = await carregarBiblioteca();
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  const cartoes = await Promise.all(duelos.map(async (duelo) => {
    const lista = criar('ol', '', 'lista-treino');
    lista.append(...await Promise.all(duelo.exercicios.map(async (id) => {
      const registro = await lerRegistro(id, hoje());
      const feitas = registro?.feitas ?? 0;
      const linha = criar('li');
      const botao = botaoDe('', () => anotarNoDuelo(id), 'item');
      botao.append(miniatura(porId.get(id)), criar('span', porId.get(id)?.nome ?? id, 'nome'),
        criar('small', feitas ? `Hoje: ${feitas} série(s) anotada(s)` : 'Toque para anotar', 'suave'));
      linha.append(botao);
      return linha;
    })));
    const cartao = criar('div', '', 'cartao duelo');
    cartao.append(criar('p', `⚔️ Duelo · dia ${diaDoDesafio(duelo)} de ${duelo.desafio_dias}`, 'patente'),
      criar('h2', duelo.nome), lista);
    return cartao;
  }));
  destino.replaceChildren(...cartoes);
}

// Pergunta ao servidor quais duelos estão valendo. Sem internet, fica o que já estava guardado.
async function atualizarDuelos() {
  try {
    const eu = navigator.onLine ? await acesso() : null;
    if (eu) localStorage.setItem('duelos', JSON.stringify(await chamar('meus_duelos', {}, eu)));
  } catch (e) {
    console.error(e);
  }
  await desenharCartaoDeDuelo();
}

// Anota as séries sem mexer no treino: o registro é o mesmo usado nos treinos.
async function anotarNoDuelo(id) {
  if (!contexto) return;
  const exercicio = porIdAtual(id);
  if (!exercicio) return;
  aberto = null;
  const item = { ...novoItem(contexto.perfil, exercicio), series: 3, avulso: true };
  const topo = criar('div', '', 'topo');
  topo.append(criar('h2', exercicio.nome), botaoDe('Fechar', () => janela.close()));
  janela.replaceChildren(topo, montarImagem(exercicio), linkDeVideo(exercicio), ...await montarRegistro(item));
  if (!janela.open) janela.showModal();
  janela.scrollTop = 0;
}

janela.addEventListener('close', async () => {
  if (aberto || !duelosValendo().length) return;
  await desenharCartaoDeDuelo();
  await enviarTreinos();
});

// ---------- Escolher o exercício ----------
async function escolherExercicioDoDuelo(grupo, depois) {
  const exercicios = (await carregarBiblioteca()).filter((e) => e.g !== 'cardio');
  const folha = criar('dialog', '', 'folha escolher-duelo');
  folha.setAttribute('aria-label', 'Escolher meu exercício');

  const topo = criar('div', '', 'topo');
  topo.append(criar('h2', 'Meu exercício'), botaoDe('Fechar', () => folha.close()));
  const busca = document.createElement('input');
  busca.type = 'search';
  busca.placeholder = 'Buscar exercício';
  busca.setAttribute('aria-label', 'Buscar exercício');
  const musculo = document.createElement('select');
  musculo.setAttribute('aria-label', 'Grupo muscular');
  musculo.append(new Option('Todos os músculos', ''),
    ...Object.entries(GRUPOS).filter(([v]) => v !== 'cardio').map(([v, t]) => new Option(t, v)));

  const linhas = [...exercicios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((e) => {
    const linha = criar('li');
    const botao = botaoDe('', async () => {
      if (!confirm(`Escolher "${e.nome}" para o duelo? Todo mundo do grupo vai disputar esse exercício.`)) return;
      try {
        const eu = await acesso();
        if (!eu) return;
        await chamar('escolher_exercicio', { g: grupo.id, escolhido: e.id }, eu);
      } catch (erro) {
        console.error(erro);
        alert(erro.message === 'duelo_travado' ? 'O duelo já começou: os exercícios estão travados.'
          : 'Não consegui agora. Confira a internet e tente de novo.');
        return;
      }
      folha.close();
      depois();
    }, 'item');
    botao.append(miniatura(e), criar('span', e.nome, 'nome'), criar('small', `${GRUPOS[e.g]} · ${e.eq}`, 'suave'));
    linha.append(botao);
    linha.dataset.busca = semAcento(e.nome);
    linha.dataset.grupo = e.g;
    return linha;
  });

  const filtrar = () => {
    const palavras = semAcento(busca.value).split(/\s+/).filter(Boolean);
    for (const linha of linhas) {
      linha.hidden = (musculo.value && linha.dataset.grupo !== musculo.value)
        || !palavras.every((p) => linha.dataset.busca.includes(p));
    }
  };
  busca.addEventListener('input', filtrar);
  musculo.addEventListener('change', filtrar);

  const lista = criar('ul', '', 'escolha-itens');
  lista.append(...linhas);
  folha.append(topo, busca, musculo, lista);
  folha.addEventListener('close', () => folha.remove());
  document.body.append(folha);
  folha.showModal();
}

// A "mensagem do sistema": mostra em que pé está o duelo, no chat e na tela do grupo.
function avisoDoSistema(grupo, eu, nomes, depois) {
  const caixa = criar('div', '', 'sistema');
  const meu = grupo.membros.find((m) => m.id === eu.id);
  const escolher = (texto) => botaoDe(texto, () => escolherExercicioDoDuelo(grupo, depois), 'principal sem-margem');
  caixa.append(criar('strong', '⚔️ Sistema'));
  if (grupo.comecou_em) {
    caixa.append(criar('p', diaDoDesafio(grupo) > grupo.desafio_dias
      ? 'O duelo acabou. Veja os pódios na tela do grupo.'
      : 'Duelo valendo! Anote suas séries no cartão do duelo, na tela Início.'));
  } else if (!meu?.exercicio) {
    caixa.append(criar('p', 'Cada pessoa escolhe um exercício. Depois o líder começa o duelo.'),
      escolher('Escolher meu exercício'));
  } else {
    caixa.append(criar('p', `Seu exercício: ${nomes(meu.exercicio)}.`), escolher('Trocar meu exercício'));
  }
  return caixa;
}

// ---------- Pódios ----------
// Devolve, para cada exercício do duelo, as pessoas em ordem de colocação.
function classificarDuelo(membros, linhas) {
  const exercicios = [...new Set(membros.map((m) => m.exercicio).filter(Boolean))];
  return exercicios.map((id) => ({
    id,
    colocados: linhas.filter((l) => l[1] === id)
      .map(([pessoa, , forca, carga, reps, maxReps]) => ({
        pessoa: membros.find((m) => m.id === pessoa), forca: Number(forca), carga: Number(carga), reps, maxReps
      }))
      .filter((r) => r.pessoa)
      .sort((a, b) => b.forca - a.forca || b.maxReps - a.maxReps)
  }));
}

// Campeão geral: mais ouros; empate, mais pratas; depois bronzes.
function quadroDeMedalhas(membros, provas) {
  return membros.map((m) => {
    const medalhas = [0, 1, 2].map((lugar) => provas.filter((p) => p.colocados[lugar]?.pessoa.id === m.id).length);
    return { pessoa: m, medalhas };
  }).filter((q) => q.medalhas.some(Boolean))
    .sort((a, b) => b.medalhas[0] - a.medalhas[0] || b.medalhas[1] - a.medalhas[1] || b.medalhas[2] - a.medalhas[2]);
}

async function abrirPodiosDoDuelo(grupo) {
  const tela = criar('dialog', '', 'chat progresso');
  tela.setAttribute('aria-label', `Pódios do duelo ${grupo.nome}`);
  const topo = criar('div', '', 'chat-topo');
  topo.append(botaoDe('‹ Voltar', () => tela.close()), criar('strong', `Duelo · ${grupo.nome}`));
  const conteudo = criar('div', '', 'progresso-conteudo');
  conteudo.append(criar('p', 'Carregando…', 'suave'));
  tela.append(topo, conteudo);
  tela.addEventListener('close', () => tela.remove());
  document.body.append(tela);
  tela.showModal();

  try {
    await enviarTreinos();
    const eu = await acesso();
    if (!eu) return tela.close();
    const [linhas, exercicios] = await Promise.all([chamar('placar_do_duelo', { g: grupo.id }, eu), carregarBiblioteca()]);
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    const membros = grupo.membros.filter((m) => m.aceito);
    const provas = classificarDuelo(membros, linhas);
    const fim = diaDoDesafio(grupo) > grupo.desafio_dias;
    const medalha = (i) => ['🥇', '🥈', '🥉'][i] ?? `${i + 1}º`;
    const linhaDe = (tabela, nome, valor) => {
      const linha = tabela.insertRow();
      linha.insertCell().textContent = nome;
      linha.insertCell().textContent = valor;
    };

    const partes = [criar('p', fim ? 'Resultado final' : `Parcial · dia ${diaDoDesafio(grupo)} de ${grupo.desafio_dias}`, 'patente')];
    const quadro = quadroDeMedalhas(membros, provas);
    if (quadro.length) {
      const cartao = criar('div', '', 'cartao');
      const tabela = criar('table');
      quadro.forEach(({ pessoa, medalhas }) => linhaDe(tabela, pessoa.nome,
        `🥇${medalhas[0]}  🥈${medalhas[1]}  🥉${medalhas[2]}`));
      cartao.append(criar('h2', `${fim ? '👑 Campeão' : 'Na frente'}: ${quadro[0].pessoa.nome}`), tabela);
      partes.push(cartao);
    }
    for (const { id, colocados } of provas) {
      const cartao = criar('div', '', 'cartao');
      cartao.append(criar('h2', nomes.get(id) ?? id));
      if (colocados.length) {
        const tabela = criar('table');
        colocados.forEach((r, i) => linhaDe(tabela, `${medalha(i)} ${r.pessoa.nome}`, textoResultado(r, id)));
        cartao.append(tabela);
      } else cartao.append(criar('p', 'Ninguém anotou este ainda.', 'suave'));
      partes.push(cartao);
    }
    partes.push(criar('p', 'Força estimada junta peso e repetições: quanto você levantaria uma vez só.', 'suave'));
    conteudo.replaceChildren(...partes);
  } catch (e) {
    console.error(e);
    conteudo.replaceChildren(criar('p', 'Não consegui carregar. Confira a internet e tente de novo.', 'aviso'));
  }
}

addEventListener('hashchange', () => { if (!location.hash || location.hash === '#inicio') atualizarDuelos(); });
addEventListener('load', atualizarDuelos);

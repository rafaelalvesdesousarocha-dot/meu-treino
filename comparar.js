// ---------- Progresso do grupo: pessoas lado a lado. Usa as funções dos outros arquivos. ----------
const CORES = 8; // no gráfico, cada pessoa tem uma cor fixa (--serie-1 a --serie-8)

// Melhor série de cada exercício em cada dia finalizado. Para menores vão só as repetições.
function marcasDosDias(registros, diasFinalizados, idade, emDuelo = []) {
  const marcas = [];
  for (const { id, dia, dados } of registros) {
    if (!diasFinalizados.has(dia) && !emDuelo.includes(id)) continue;
    if (!/^[a-z0-9-]{1,80}$/.test(id)) continue;
    let melhor = null;
    let forte = { forca: 0, forca_carga: null, forca_reps: null };
    let maxReps = 0;
    for (const s of dados.series ?? []) {
      const reps = Math.min(Math.round(paraNumero(s.reps)), 1000);
      if (!reps) continue;
      const carga = idade < 18 ? 0 : Math.round(Math.min(paraNumero(s.carga), 500) * 10) / 10;
      const forca = forcaDaSerie(carga, reps);
      if (forca > forte.forca) forte = { forca, forca_carga: carga, forca_reps: reps };
      maxReps = Math.max(maxReps, reps);
      if (!melhor || carga > melhor.carga || (carga === melhor.carga && reps > melhor.reps)) melhor = { carga, reps };
    }
    if (melhor) marcas.push({ exercicio: id, dia, ...melhor, ...forte, max_reps: maxReps, quando: dados.quando ?? null });
  }
  return marcas;
}

const textoMarca = (m, id) => m.carga ? `${textoNumero(m.carga)} kg × ${m.reps}` : `${m.reps} ${EM_SEGUNDOS.includes(id) ? 's' : 'reps'}`;

// Junta as linhas do servidor: pessoa -> exercício -> marcas em ordem de data.
function organizarMarcas(linhas) {
  const pessoas = new Map();
  for (const [pessoa, exercicio, dia, carga, reps] of linhas) {
    if (!pessoas.has(pessoa)) pessoas.set(pessoa, new Map());
    const dela = pessoas.get(pessoa);
    if (!dela.has(exercicio)) dela.set(exercicio, []);
    dela.get(exercicio).push({ dia, carga: Number(carga), reps });
  }
  return pessoas;
}

const melhorMarca = (marcas) => marcas.reduce((a, b) => (b.carga > a.carga || (b.carga === a.carga && b.reps > a.reps) ? b : a));

// Quanto subiu do primeiro dia até o recorde (em carga; sem carga, em repetições).
function evolucao(marcas) {
  const campo = marcas.some((m) => m.carga) ? 'carga' : 'reps';
  const inicio = marcas.find((m) => m[campo])?.[campo];
  if (!inicio || marcas.length < 2) return null;
  return Math.round((Math.max(...marcas.map((m) => m[campo])) - inicio) / inicio * 100);
}

async function abrirProgressoDoGrupo(grupo) {
  const janela = criar('dialog', '', 'chat progresso');
  janela.setAttribute('aria-label', `Progresso do grupo ${grupo.nome}`);
  const topo = criar('div', '', 'chat-topo');
  topo.append(botaoDe('‹ Voltar', () => janela.close()), criar('strong', `Progresso · ${grupo.nome}`));
  const conteudo = criar('div', '', 'progresso-conteudo');
  conteudo.append(criar('p', 'Carregando…', 'suave'));
  janela.append(topo, conteudo);
  janela.addEventListener('close', () => janela.remove());
  document.body.append(janela);
  janela.showModal();

  try {
    await enviarTreinos();
    const eu = await acesso();
    if (!eu) return janela.close();
    const [linhas, exercicios] = await Promise.all([chamar('marcas_do_grupo', { g: grupo.id }, eu), carregarBiblioteca()]);
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    montarProgresso(conteudo, grupo, organizarMarcas(linhas), (id) => nomes.get(id) ?? id);
  } catch (e) {
    console.error(e);
    conteudo.replaceChildren(criar('p', 'Não consegui carregar. Confira a internet e tente de novo.', 'aviso'));
  }
}

function montarProgresso(conteudo, grupo, marcas, nomeDe) {
  const membros = grupo.membros.filter((m) => m.aceito)
    .map((m) => ({ ...m, marcas: marcas.get(m.id) ?? new Map() }));
  const comMarcas = membros.filter((m) => m.marcas.size);
  if (!comMarcas.length) {
    conteudo.replaceChildren(criar('p', 'Ainda não há treinos para comparar. Faça um treino, toque em "Finalizar treino" e volte aqui.', 'suave'));
    return;
  }
  // A cor segue a pessoa. Quem passar da oitava fica só na tabela.
  comMarcas.forEach((m, i) => { m.cor = i < CORES ? `var(--serie-${i + 1})` : null; });

  // Exercícios, primeiro os que mais gente faz.
  const usos = new Map();
  comMarcas.forEach((m) => m.marcas.forEach((lista, id) => {
    const u = usos.get(id) ?? { pessoas: 0, dias: 0 };
    usos.set(id, { pessoas: u.pessoas + 1, dias: u.dias + lista.length });
  }));
  const ids = [...usos.keys()].sort((a, b) => usos.get(b).pessoas - usos.get(a).pessoas
    || usos.get(b).dias - usos.get(a).dias || nomeDe(a).localeCompare(nomeDe(b)));

  const cartao = criar('div', '', 'cartao');
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Exercício comparado');
  escolha.append(...ids.map((id) => new Option(nomeDe(id), id)));
  const area = criar('div');
  const escondidos = new Set();
  const desenhar = () => desenharComparacao(area, escolha.value, comMarcas, escondidos, desenhar);
  escolha.addEventListener('change', desenhar);
  cartao.append(criar('h2', 'Evolução de cada um'), escolha, area);
  desenhar();

  const lado = criar('div', '', 'lado-a-lado');
  lado.append(...membros.map((m) => resumoDaPessoa(m, nomeDe)));
  conteudo.replaceChildren(cartao, criar('h3', 'Lado a lado (arraste para o lado)'), lado,
    criar('p', 'Vale o que foi finalizado nos últimos 6 meses.', 'suave'));
}

function resumoDaPessoa(pessoa, nomeDe) {
  const c = criar('div', '', 'cartao resumo-pessoa');
  c.append(retrato(pessoa.foto), criar('h2', pessoa.nome));
  if (!pessoa.marcas.size) {
    c.append(criar('p', 'Sem treinos ainda.', 'suave'));
    return c;
  }
  const todos = [...pessoa.marcas].map(([id, lista]) => ({ id, melhor: melhorMarca(lista), subiu: evolucao(lista) }));
  c.append(criar('p', `${todos.length} ${todos.length === 1 ? 'exercício' : 'exercícios'}`, 'suave'), criar('h3', 'Melhores recordes'));
  const item = (nome, valor) => {
    const p = criar('p', '', 'marca-item');
    p.append(criar('span', nome), criar('strong', valor));
    return p;
  };
  c.append(...[...todos].sort((a, b) => b.melhor.carga - a.melhor.carga || b.melhor.reps - a.melhor.reps)
    .slice(0, 3).map((t) => item(nomeDe(t.id), textoMarca(t.melhor, t.id))));

  const medidos = todos.filter((t) => t.subiu !== null).sort((a, b) => b.subiu - a.subiu);
  if (medidos.length) c.append(criar('h3', 'Mais evoluiu'), item(nomeDe(medidos[0].id), `+${medidos[0].subiu}%`));
  if (medidos.length > 1) c.append(criar('h3', 'Menos evoluiu'), item(nomeDe(medidos.at(-1).id), `+${medidos.at(-1).subiu}%`));
  return c;
}

function desenharComparacao(area, id, pessoas, escondidos, redesenhar) {
  const fazem = pessoas.filter((p) => p.marcas.has(id));
  const porCarga = fazem.some((p) => p.marcas.get(id).some((m) => m.carga));
  const unidade = porCarga ? 'kg' : EM_SEGUNDOS.includes(id) ? 's' : 'reps';
  const valor = (m) => (porCarga ? m.carga : m.reps);

  // Legenda: toque para esconder ou mostrar a linha de alguém.
  const legenda = criar('div', '', 'legenda');
  fazem.filter((p) => p.cor).forEach((p) => {
    const b = botaoDe(p.nome, () => {
      if (escondidos.has(p.id)) escondidos.delete(p.id);
      else escondidos.add(p.id);
      redesenhar();
    });
    b.style.setProperty('--cor', p.cor);
    b.setAttribute('data-ligado', String(!escondidos.has(p.id)));
    b.setAttribute('aria-label', `${escondidos.has(p.id) ? 'Mostrar' : 'Esconder'} ${p.nome}`);
    legenda.append(b);
  });

  const series = fazem.filter((p) => p.cor && !escondidos.has(p.id))
    .map((p) => ({ nome: p.nome, cor: p.cor, pontos: p.marcas.get(id).filter(valor).map((m) => ({ dia: m.dia, v: valor(m) })) }))
    .filter((s) => s.pontos.length);

  // Recordes em tabela: os mesmos dados do gráfico, sem depender de cor.
  const tabela = criar('table');
  fazem.map((p) => ({ p, melhor: melhorMarca(p.marcas.get(id)) }))
    .sort((a, b) => b.melhor.carga - a.melhor.carga || b.melhor.reps - a.melhor.reps)
    .forEach(({ p, melhor }, i) => {
      const linha = tabela.insertRow();
      linha.insertCell().textContent = `${['🥇', '🥈', '🥉'][i] ?? `${i + 1}º`} ${p.nome}`;
      const subiu = evolucao(p.marcas.get(id));
      linha.insertCell().textContent = textoMarca(melhor, id) + (subiu ? ` (+${subiu}%)` : '');
    });

  area.replaceChildren(legenda, ...(series.length ? graficoDoGrupo(series, unidade) : []),
    criar('h3', 'Recordes neste exercício'), tabela);
}

function graficoDoGrupo(series, unidade) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, atributos, texto) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    if (texto !== undefined) e.textContent = texto;
    return e;
  };
  const L = 320, A = 190, esquerda = 36, direita = 12, topo = 14, base = 160;
  const valores = series.flatMap((s) => s.pontos.map((p) => p.v));
  const dias = [...new Set(series.flatMap((s) => s.pontos.map((p) => p.dia)))].sort();
  const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => (Math.max(...valores) - Math.min(...valores)) / s <= 3) ?? 1000;
  const minimo = Math.max(0, Math.floor(Math.min(...valores) / passo) * passo - passo);
  const maximo = Math.ceil(Math.max(...valores) / passo) * passo + passo;
  const tempo = (dia) => new Date(dia + 'T12:00').getTime();
  const x = (dia) => dias.length === 1 ? (esquerda + L - direita) / 2
    : esquerda + 8 + (tempo(dia) - tempo(dias[0])) / (tempo(dias.at(-1)) - tempo(dias[0])) * (L - direita - esquerda - 16);
  const y = (v) => base - (v - minimo) / (maximo - minimo) * (base - topo);

  const svg = el('svg', { viewBox: `0 0 ${L} ${A}`, class: 'grafico comparado', role: 'img',
    'aria-label': `Gráfico em ${unidade} por dia, uma linha por pessoa. Os recordes estão na tabela abaixo.` });
  for (let v = minimo; v <= maximo; v += passo) {
    svg.append(el('line', { x1: esquerda, x2: L - direita, y1: y(v), y2: y(v), class: 'grade' }),
      el('text', { x: esquerda - 6, y: y(v) + 4, 'text-anchor': 'end' }, textoNumero(v)));
  }
  const guia = el('line', { y1: topo, y2: base, class: 'guia' });
  svg.append(guia);
  for (const s of series) {
    const linha = el('polyline', { points: s.pontos.map((p) => `${x(p.dia)},${y(p.v)}`).join(' '), class: 'linha-de' });
    linha.style.stroke = s.cor;
    svg.append(linha);
    for (const p of s.pontos) {
      const ponto = el('circle', { cx: x(p.dia), cy: y(p.v), r: 4, class: 'ponto-de' });
      ponto.style.fill = s.cor;
      svg.append(ponto);
    }
  }
  svg.append(el('text', { x: esquerda, y: A - 8 }, dataCurta(dias[0])));
  if (dias.length > 1) svg.append(el('text', { x: L - direita, y: A - 8, 'text-anchor': 'end' }, dataCurta(dias.at(-1))));

  const leitura = criar('p', '', 'leitura');
  const mostrar = (dia) => {
    const doDia = series.map((s) => [s.nome, s.pontos.find((p) => p.dia === dia)]).filter(([, p]) => p);
    leitura.textContent = `${dataCurta(dia)}: ${doDia.map(([nome, p]) => `${nome} ${textoNumero(p.v)} ${unidade}`).join(' · ')}`;
    guia.setAttribute('x1', x(dia));
    guia.setAttribute('x2', x(dia));
  };
  const tocar = (evento) => {
    const caixa = svg.getBoundingClientRect();
    const alvo = (evento.clientX - caixa.left) / caixa.width * L;
    mostrar(dias.reduce((melhor, dia) => (Math.abs(x(dia) - alvo) < Math.abs(x(melhor) - alvo) ? dia : melhor), dias[0]));
  };
  svg.addEventListener('pointerdown', tocar);
  svg.addEventListener('pointermove', tocar);
  mostrar(dias.at(-1));
  return [leitura, svg];
}

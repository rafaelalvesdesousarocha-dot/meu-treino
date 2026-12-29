// ---------- Progressão: tudo é calculado a partir dos registros de carga ----------
// Nada é guardado à parte, então o backup já leva seu XP, recordes e conquistas.

const PATENTES = [[30, 'Lenda'], [20, 'Elite'], [15, 'Veterano'], [10, 'Determinado'], [5, 'Aprendiz'], [1, 'Novato']];

const paraNumero = (texto) => {
  const n = Number(String(texto ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const textoNumero = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const dataCurta = (dia) => dia.split('-').reverse().slice(0, 2).join('/');

// Segunda-feira da semana de um dia "2026-12-31".
function semanaDe(dia) {
  const [a, m, d] = dia.split('-').map(Number);
  const data = new Date(a, m - 1, d, 12);
  data.setDate(data.getDate() - ((data.getDay() + 6) % 7));
  return [data.getFullYear(), data.getMonth() + 1, data.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
const semanasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 6048e5);

function metas(perfil) {
  const { vagas, series, cardio } = volume(perfil);
  return {
    seriesDia: Math.round(vagas * series * 0.6),
    diasSemana: perfil.dias,
    seriesSemana: Math.round(perfil.dias * vagas * series * 0.8),
    cardioSemana: perfil.dias * cardio
  };
}

// registros: lista de { id, dia, dados }. diaDeHoje: "2026-12-31".
function calcularProgresso(registros, perfil, diaDeHoje) {
  const menor = perfil.idade < 18;
  // Recorde de carga vale XP em qualquer idade, para quem treina há mais de 3 meses.
  const contaPR = perfil.experiencia !== 'iniciante' || perfil.comecando === false;
  const meta = metas(perfil);
  const dias = new Map();       // dia -> { series, cardio }
  const historico = new Map();  // exercício -> [{ dia, carga, reps }] em ordem de data
  const exercicios = new Set();
  let batidos = 0;
  let volumeTotal = 0;

  for (const { id, dia, dados } of [...registros].sort((a, b) => a.dia.localeCompare(b.dia))) {
    const feitas = (dados.series ?? []).slice(0, 3)
      .map((s) => ({ carga: paraNumero(s.carga), reps: paraNumero(s.reps) }))
      .filter((s) => s.reps);
    const minutos = Math.min(paraNumero(dados.minutos), 300);
    if (!feitas.length && !minutos) continue;

    const doDia = dias.get(dia) ?? { series: 0, cardio: 0 };
    doDia.series += feitas.length;
    doDia.cardio += minutos;
    dias.set(dia, doDia);
    exercicios.add(id);
    volumeTotal += feitas.reduce((t, s) => t + s.carga * s.reps, 0);

    const melhor = feitas.reduce((a, b) => (b.carga > a.carga || (b.carga === a.carga && b.reps > a.reps) ? b : a),
      { carga: 0, reps: 0 });
    if (melhor.carga) {
      const lista = historico.get(id) ?? [];
      // Só conta recorde quando passa uma marca que já existia.
      if (lista.length && melhor.carga > Math.max(...lista.map((p) => p.carga))) batidos++;
      lista.push({ dia, ...melhor });
      historico.set(id, lista);
    }
  }

  const semanas = new Map(); // segunda-feira -> { dias, series, cardio }
  let xp = contaPR ? batidos * 50 : 0;
  let series = 0;
  let cardio = 0;
  for (const [dia, d] of dias) {
    series += d.series;
    cardio += d.cardio;
    xp += d.series * 10 + Math.min(d.cardio * 2, 60) + (d.series >= meta.seriesDia ? 30 : 0);
    const s = semanas.get(semanaDe(dia)) ?? { dias: 0, series: 0, cardio: 0 };
    s.dias++;
    s.series += d.series;
    s.cardio += d.cardio;
    semanas.set(semanaDe(dia), s);
  }
  let completas = 0;
  let sequencia = 0;
  let maiorSequencia = 0;
  let anterior = null;
  for (const [segunda, s] of [...semanas].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (s.series >= meta.seriesSemana) xp += 100;
    if (meta.cardioSemana && s.cardio >= meta.cardioSemana) xp += 50;
    if (s.dias < meta.diasSemana) continue;
    xp += 150;
    completas++;
    sequencia = anterior && semanasEntre(anterior, segunda) === 1 ? sequencia + 1 : 1;
    maiorSequencia = Math.max(maiorSequencia, sequencia);
    anterior = segunda;
  }

  // Cada nível pede um pouco mais de XP que o anterior.
  let nivel = 1;
  let resto = xp;
  while (resto >= 200 + 50 * (nivel - 1)) resto -= 200 + 50 * (nivel++ - 1);

  const hojeFeito = dias.get(diaDeHoje) ?? { series: 0, cardio: 0 };
  const semana = semanas.get(semanaDe(diaDeHoje)) ?? { dias: 0, series: 0, cardio: 0 };
  const missoes = [
    { quando: 'Hoje', nome: `Registrar ${meta.seriesDia} séries`, valor: hojeFeito.series, alvo: meta.seriesDia, xp: 30 },
    { quando: 'Semana', nome: `Treinar ${meta.diasSemana} dia(s)`, valor: semana.dias, alvo: meta.diasSemana, xp: 150 },
    { quando: 'Semana', nome: `Registrar ${meta.seriesSemana} séries`, valor: semana.series, alvo: meta.seriesSemana, xp: 100 },
    { quando: 'Semana', nome: `Fazer ${meta.cardioSemana} min de cardio`, valor: semana.cardio, alvo: meta.cardioSemana, xp: 50 }
  ].filter((m) => m.alvo);

  const conquistas = [
    ['Primeiro passo', 'Registrar o primeiro treino', dias.size, 1],
    ['Semana completa', 'Bater a meta de dias em uma semana', completas, 1],
    ['Explorador', 'Fazer 15 exercícios diferentes', exercicios.size, 15],
    ['Dez treinos', 'Treinar em 10 dias', dias.size, 10],
    ['Cem séries', 'Registrar 100 séries', series, 100],
    ['Fôlego', 'Somar 100 minutos de cardio', cardio, 100],
    ['Constância', 'Bater a meta 4 semanas seguidas', maiorSequencia, 4],
    ['Cinquenta treinos', 'Treinar em 50 dias', dias.size, 50],
    ['Quinhentas séries', 'Registrar 500 séries', series, 500],
    ['Maratonista', 'Somar 500 minutos de cardio', cardio, 500],
    ['Nível 10', 'Chegar ao nível 10', nivel, 10],
    ...(contaPR ? [
      ['Superação', 'Bater um recorde de carga', batidos, 1],
      ['Dez recordes', 'Bater 10 recordes de carga', batidos, 10]
    ] : []),
    ...(menor ? [] : [
      ['Dez toneladas', 'Somar 10.000 kg (carga × repetições)', volumeTotal, 10000]
    ])
  ].map(([nome, descricao, valor, alvo]) => ({ nome, descricao, valor: Math.min(valor, alvo), alvo, feita: valor >= alvo }));

  return {
    xp, nivel, xpNoNivel: resto, xpDoNivel: 200 + 50 * (nivel - 1),
    patente: PATENTES.find(([minimo]) => nivel >= minimo)[1],
    historico, missoes, conquistas, contaPR, diasTreinados: dias.size
  };
}

// ---------- Desenho na tela ----------
function barra(valor, alvo, rotulo) {
  const b = document.createElement('progress');
  b.max = alvo;
  b.value = Math.min(valor, alvo);
  b.setAttribute('aria-label', rotulo);
  return b;
}

function cartaoNivel(p) {
  const cartao = criar('div', '', 'cartao nivel');
  cartao.append(
    criar('span', p.patente, 'patente'),
    criar('strong', `Nível ${p.nivel}`, 'grande'),
    barra(p.xpNoNivel, p.xpDoNivel, 'XP do nível'),
    criar('p', `${p.xpNoNivel} de ${p.xpDoNivel} XP para o próximo nível · ${p.xp} XP no total`, 'suave'));
  return cartao;
}

function linhaDeMeta(titulo, detalhe, valor, alvo, feita) {
  const linha = criar('li', '', feita ? 'feita' : '');
  linha.append(criar('span', `${titulo}`), criar('small', detalhe, 'suave'),
    barra(valor, alvo, titulo));
  return linha;
}

function cartaoMissoes(p) {
  const cartao = criar('div', '', 'cartao');
  const lista = criar('ul', '', 'metas');
  lista.append(...p.missoes.map((m) => linhaDeMeta(m.nome,
    `${m.quando} · ${Math.min(m.valor, m.alvo)} de ${m.alvo} · +${m.xp} XP`, m.valor, m.alvo, m.valor >= m.alvo)));
  cartao.append(criar('h2', 'Missões'), lista, criar('p', p.contaPR
    ? 'Bateu um recorde de carga em um exercício? +50 XP, mesmo que a subida seja pequena.'
    : 'Recordes de carga passam a valer XP depois de 3 meses de treino.', 'suave'));
  return cartao;
}

function cartaoConquistas(p) {
  const cartao = criar('div', '', 'cartao');
  const lista = criar('ul', '', 'metas');
  lista.append(...p.conquistas.map((c) => linhaDeMeta(c.nome,
    c.feita ? c.descricao : `${c.descricao} · ${textoNumero(c.valor)} de ${textoNumero(c.alvo)}`,
    c.valor, c.alvo, c.feita)));
  cartao.classList.add('conquistas');
  cartao.append(criar('h2', `Conquistas (${p.conquistas.filter((c) => c.feita).length} de ${p.conquistas.length})`), lista);
  return cartao;
}

// Gráfico de linha: maior carga de cada dia em um exercício.
function graficoDeCarga(pontos) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, atributos, texto) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
    if (texto) e.textContent = texto;
    return e;
  };
  const L = 320, A = 180, esquerda = 36, direita = 14, topo = 16, base = 152;
  const cargas = pontos.map((p) => p.carga);
  const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => (Math.max(...cargas) - Math.min(...cargas)) / s <= 3) ?? 1000;
  const minimo = Math.max(0, Math.floor(Math.min(...cargas) / passo) * passo - passo);
  const maximo = Math.ceil(Math.max(...cargas) / passo) * passo + passo;
  const tempo = pontos.map((p) => new Date(p.dia + 'T12:00').getTime());
  const x = (i) => tempo.length === 1 ? (esquerda + L - direita) / 2
    : esquerda + 6 + (tempo[i] - tempo[0]) / (tempo.at(-1) - tempo[0]) * (L - direita - esquerda - 12);
  const y = (v) => base - (v - minimo) / (maximo - minimo) * (base - topo);

  const svg = el('svg', { viewBox: `0 0 ${L} ${A}`, class: 'grafico', role: 'img',
    'aria-label': 'Gráfico da maior carga por dia. Os valores estão na tabela abaixo.' });
  for (let v = minimo; v <= maximo; v += passo) {
    svg.append(el('line', { x1: esquerda, x2: L - direita, y1: y(v), y2: y(v), class: 'grade' }),
      el('text', { x: esquerda - 6, y: y(v) + 4, 'text-anchor': 'end' }, textoNumero(v)));
  }
  const guia = el('line', { y1: topo, y2: base, class: 'guia', visibility: 'hidden' });
  svg.append(guia, el('polyline', { points: pontos.map((p, i) => `${x(i)},${y(p.carga)}`).join(' '), class: 'linha' }),
    ...pontos.map((p, i) => el('circle', { cx: x(i), cy: y(p.carga), r: 4, class: 'ponto' })),
    el('text', { x: esquerda, y: A - 8 }, dataCurta(pontos[0].dia)));
  if (pontos.length > 1) svg.append(el('text', { x: L - direita, y: A - 8, 'text-anchor': 'end' }, dataCurta(pontos.at(-1).dia)));

  const leitura = criar('p', '', 'leitura');
  const mostrar = (i) => {
    const p = pontos[i];
    leitura.textContent = `${dataCurta(p.dia)}: ${textoNumero(p.carga)} kg × ${p.reps}`;
    guia.setAttribute('x1', x(i));
    guia.setAttribute('x2', x(i));
    guia.setAttribute('visibility', 'visible');
  };
  const tocar = (evento) => {
    const caixa = svg.getBoundingClientRect();
    const alvo = (evento.clientX - caixa.left) / caixa.width * L;
    mostrar(pontos.reduce((melhor, _, i) => (Math.abs(x(i) - alvo) < Math.abs(x(melhor) - alvo) ? i : melhor), 0));
  };
  svg.addEventListener('pointerdown', tocar);
  svg.addEventListener('pointermove', tocar);
  mostrar(pontos.length - 1);
  return [leitura, svg];
}

let exercicioNoGrafico = null;

function cartaoCargas(p, nomeDe) {
  const cartao = criar('div', '', 'cartao');
  cartao.append(criar('h2', 'Evolução da carga'));
  const ids = [...p.historico.keys()].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b)));
  if (!ids.length) {
    cartao.append(criar('p', 'Anote carga e repetições em um exercício para ver o gráfico e os recordes.', 'suave'));
    return [cartao];
  }
  if (!ids.includes(exercicioNoGrafico)) {
    exercicioNoGrafico = [...ids].sort((a, b) => p.historico.get(b).length - p.historico.get(a).length)[0];
  }
  const escolha = document.createElement('select');
  escolha.setAttribute('aria-label', 'Exercício do gráfico');
  escolha.append(...ids.map((id) => new Option(nomeDe(id), id, false, id === exercicioNoGrafico)));
  const area = criar('div');
  const desenhar = () => {
    const pontos = p.historico.get(exercicioNoGrafico);
    const detalhes = criar('details');
    const tabela = criar('table');
    for (const ponto of [...pontos].reverse()) {
      const linha = tabela.insertRow();
      linha.insertCell().textContent = ponto.dia.split('-').reverse().join('/');
      linha.insertCell().textContent = `${textoNumero(ponto.carga)} kg × ${ponto.reps}`;
    }
    detalhes.append(criar('summary', 'Ver tabela'), tabela);
    area.replaceChildren(...graficoDeCarga(pontos), detalhes);
  };
  escolha.addEventListener('change', () => { exercicioNoGrafico = escolha.value; desenhar(); });
  desenhar();
  cartao.append(escolha, area);

  const recordes = criar('div', '', 'cartao');
  const tabela = criar('table');
  for (const id of ids) {
    const melhor = p.historico.get(id).reduce((a, b) => (b.carga > a.carga ? b : a));
    const linha = tabela.insertRow();
    linha.insertCell().textContent = nomeDe(id);
    linha.insertCell().textContent = `${textoNumero(melhor.carga)} kg × ${melhor.reps} (${dataCurta(melhor.dia)})`;
  }
  recordes.append(criar('h2', 'Recordes'), tabela);
  return [cartao, recordes];
}

function cartaoInicio(p) {
  const feitas = p.conquistas.filter((c) => c.feita);
  // Sem nenhum treino ainda, a próxima é a primeira da lista.
  const faltam = p.conquistas.filter((c) => !c.feita);
  const proxima = p.diasTreinados ? faltam.sort((a, b) => b.valor / b.alvo - a.valor / a.alvo)[0] : faltam[0];
  const numeros = criar('div', '', 'numeros');
  const semana = p.missoes[1];
  for (const [valor, rotulo] of [[`${semana.valor}/${semana.alvo}`, 'dias na semana'], [p.diasTreinados, 'dias de treino'], [p.xp, 'XP total']]) {
    const caixa = criar('div');
    caixa.append(criar('strong', String(valor)), criar('span', rotulo));
    numeros.append(caixa);
  }
  const partes = [criar('p', `${p.patente} · Nível ${p.nivel}`, 'patente'), barra(p.xpNoNivel, p.xpDoNivel, 'XP do nível'), numeros];
  if (feitas.length) partes.push(criar('p', `🏆 ${feitas.slice(-3).map((c) => c.nome).join(' · ')}`));
  if (proxima) partes.push(criar('p', `Próxima conquista: ${proxima.nome} (${proxima.descricao.toLowerCase()})`, 'suave'));
  return partes;
}

async function atualizarProgresso() {
  if (!perfilAtual) return;
  try {
    const exercicios = await carregarBiblioteca();
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    const p = calcularProgresso(await lerRegistros(), perfilAtual, hoje());
    document.getElementById('resumo-inicio').replaceChildren(...cartaoInicio(p));
    document.getElementById('tela-progressao').replaceChildren(
      cartaoNivel(p), botaoDe('📤 Compartilhar meu progresso', compartilharMeuProgresso, 'largo compartilhar'), cartaoMissoes(p), ...cartaoCargas(p, (id) => nomes.get(id) ?? id), cartaoConquistas(p));
  } catch (e) {
    console.error(e);
    document.getElementById('tela-progressao').replaceChildren(
      criar('p', 'Não consegui calcular sua progressão. Feche e abra o app.', 'aviso'));
  }
}
addEventListener('hashchange', atualizarProgresso);
document.getElementById('exercicio').addEventListener('close', atualizarProgresso);

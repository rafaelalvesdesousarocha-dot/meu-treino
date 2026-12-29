// ---------- Todos os exercícios do banco, com busca e ficha de cada um ----------
const MOVIMENTOS = {
  'abdominal': 'Flexão de tronco', 'abducao': 'Abdução de quadril', 'aducao': 'Adução de quadril',
  'agachamento': 'Agachamento', 'agachamento-isometrico': 'Agachamento parado', 'anti-extensao': 'Segurar o tronco',
  'anti-rotacao': 'Resistir ao giro do tronco', 'avanco': 'Avanço / afundo', 'balanco-quadril': 'Balanço de quadril',
  'cardio': 'Cardio', 'coice': 'Coice', 'crucifixo': 'Crucifixo', 'crucifixo-declinado': 'Crucifixo declinado',
  'crucifixo-inclinado': 'Crucifixo inclinado', 'desenvolvimento': 'Desenvolvimento (empurrar para cima)',
  'dobradica-quadril': 'Dobrar o quadril (terra / stiff)', 'elevacao-frontal': 'Elevação frontal',
  'elevacao-lateral': 'Elevação lateral', 'elevacao-pelvica': 'Elevação pélvica', 'elevacao-pernas': 'Elevação de pernas',
  'encolhimento': 'Encolhimento', 'extensao-joelho': 'Extensão de joelho', 'extensao-lombar': 'Extensão lombar',
  'extensao-punho': 'Extensão de punho', 'flexao-joelho': 'Flexão de joelho', 'flexao-lateral-tronco': 'Flexão lateral de tronco',
  'leg-press': 'Leg press', 'mergulho': 'Mergulho', 'ombro-posterior': 'Ombro posterior', 'panturrilha': 'Panturrilha',
  'prancha': 'Prancha', 'prancha-lateral': 'Prancha lateral', 'pullover': 'Pullover', 'puxada': 'Puxada',
  'remada': 'Remada', 'remada-alta': 'Remada alta', 'rosca-apoiada': 'Rosca apoiada', 'rosca-inversa': 'Rosca inversa',
  'rosca-neutra': 'Rosca neutra (martelo)', 'rosca-punho': 'Rosca de punho', 'rosca-supinada': 'Rosca direta / alternada',
  'rotacao-externa': 'Rotação externa do ombro', 'rotacao-tronco': 'Rotação de tronco', 'salto': 'Salto',
  'supino-declinado': 'Supino declinado', 'supino-fechado': 'Supino fechado', 'supino-inclinado': 'Supino inclinado',
  'supino-reto': 'Supino reto', 'tibial': 'Tibial (frente da canela)', 'triceps-acima': 'Tríceps acima da cabeça',
  'triceps-extensao': 'Extensão de tríceps', 'triceps-polia': 'Tríceps na polia'
};
const TIPOS = { maquina: 'Máquina', polia: 'Polia', livre: 'Peso livre', cardio: 'Cardio', calistenia: 'Calistenia (peso do corpo)' };
const SITUACAO = {
  pesquisado: 'Aparelho pesquisado', basico: 'Equipamento ou movimento comum',
  confirmado: 'Confirmado por você', a_confirmar: 'A confirmar'
};

// "Elevação" é encontrada digitando "elevacao".
const semAcento = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nomeDoMusculo = (m) => GRUPOS[m] ?? m.charAt(0).toUpperCase() + m.slice(1);

const fichaExercicio = document.getElementById('detalhe');

function abrirFicha(id, exercicios) {
  const e = exercicios.find((x) => x.id === id);
  const topo = criar('div', '', 'topo');
  const fechar = criar('button', 'Fechar');
  fechar.type = 'button';
  fechar.addEventListener('click', () => fichaExercicio.close());
  topo.append(criar('h2', e.nome), fechar);

  const dados = criar('dl');
  const linhas = [
    ['Grupo', GRUPOS[e.g]],
    ['Músculo principal', e.musculo],
    ['Também trabalha', e.s.map(nomeDoMusculo).join(', ') || '—'],
    ['Equipamento', e.eq],
    ['Tipo', TIPOS[e.tipo] ?? e.tipo],
    ['Movimento', MOVIMENTOS[e.padrao] ?? e.padrao],
    ['Exige mais', e.estresse.map((a) => ARTICULACOES[a]).join(', ') || '—'],
    ['Situação', SITUACAO[e.status] ?? e.status]
  ];
  for (const [nome, valor] of linhas) dados.append(criar('dt', nome), criar('dd', valor));

  const partes = [topo, montarImagem(e), linkDeVideo(e)];
  if (contexto) {
    partes.push(botaoDe('Colocar no meu treino (substituir)', () => {
      fichaExercicio.close();
      comecarTroca(e);
    }, 'principal'));
  }
  partes.push(dados);
  if (e.tecnico || TECNICOS.includes(e.id)) partes.push(criar('p', 'Movimento técnico: peça orientação a um professor.', 'aviso'));
  if (e.soBanco) partes.push(criar('p', 'Não entra nos treinos automáticos. Você pode colocar no seu treino pelo botão acima.', 'suave'));
  if (e.nota) partes.push(criar('p', e.nota, 'suave'));

  const similares = exercicios.filter((x) => e.similares.includes(x.id));
  if (similares.length) {
    const lista = criar('div', '', 'substitutos');
    lista.append(...similares.map((s) => {
      const botao = criar('button', s.nome);
      botao.type = 'button';
      botao.addEventListener('click', () => abrirFicha(s.id, exercicios));
      return botao;
    }));
    partes.push(criar('h3', 'Similares'), lista);
  }
  fichaExercicio.replaceChildren(...partes);
  if (!fichaExercicio.open) fichaExercicio.showModal();
  fichaExercicio.scrollTop = 0;
}

let listaMontada = false;
async function montarBiblioteca() {
  if (listaMontada) return;
  listaMontada = true;
  const destino = document.getElementById('lista-banco');
  let exercicios;
  try {
    exercicios = await carregarBiblioteca();
  } catch (e) {
    listaMontada = false;
    destino.replaceChildren(criar('p', 'Não consegui carregar a lista. Feche e abra o app.', 'aviso'));
    return;
  }
  const linhas = [...exercicios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((e) => {
    const linha = criar('li');
    const botao = criar('button', '', 'item');
    botao.type = 'button';
    botao.addEventListener('click', () => abrirFicha(e.id, exercicios));
    botao.append(miniatura(e), criar('span', e.nome, 'nome'), criar('small', `${GRUPOS[e.g]} · ${e.eq}`, 'suave'));
    linha.append(botao);
    linha.dataset.busca = semAcento(e.nome);
    return linha;
  });
  destino.replaceChildren(...linhas);

  const busca = document.getElementById('busca');
  const filtrar = () => {
    // Todas as palavras digitadas precisam aparecer no nome, em qualquer ordem.
    const palavras = semAcento(busca.value).split(/\s+/).filter(Boolean);
    let achados = 0;
    for (const linha of linhas) {
      linha.hidden = !palavras.every((p) => linha.dataset.busca.includes(p));
      if (!linha.hidden) achados++;
    }
    document.getElementById('total-banco').textContent = achados
      ? `${achados} exercício(s)`
      : 'Nenhum exercício com esse nome.';
  };
  busca.addEventListener('input', filtrar);
  filtrar();
}

const aoMudarDeTela = () => { if (location.hash === '#exercicios') montarBiblioteca(); };
addEventListener('hashchange', aoMudarDeTela);
aoMudarDeTela();

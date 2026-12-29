// ---------- Gerador de treinos (regras, sem internet) ----------

// Cada treino: título e, em ordem de importância, os grupos das 6 vagas de força.
const DIVISOES = {
  AB: [
    ['superiores', 'peito costas ombros biceps triceps costas'],
    ['inferiores e abdômen', 'quadriceps posterior gluteos quadriceps abdomen panturrilha']
  ],
  ABC: [
    ['peito, ombros e tríceps', 'peito peito ombros triceps peito ombros'],
    ['costas e bíceps', 'costas costas biceps costas biceps costas'],
    ['pernas e abdômen', 'quadriceps posterior quadriceps gluteos abdomen panturrilha']
  ],
  ABCD: [
    ['peito e tríceps', 'peito peito triceps peito triceps peito'],
    ['costas e bíceps', 'costas costas biceps costas biceps costas'],
    ['pernas e glúteos', 'quadriceps gluteos posterior quadriceps abdutores panturrilha'],
    ['ombros e abdômen', 'ombros ombros abdomen ombros abdomen ombros']
  ],
  ABCDE: [
    ['peito', 'peito peito peito peito peito peito'],
    ['costas', 'costas costas costas costas costas costas'],
    ['quadríceps e panturrilha', 'quadriceps quadriceps panturrilha quadriceps adutores quadriceps'],
    ['ombros e braços', 'ombros biceps triceps ombros biceps triceps'],
    ['posterior e glúteos', 'posterior gluteos posterior gluteos abdutores gluteos']
  ]
};

// Ordem de preferência em cada grupo, no formato "id:movimento".
// Dois exercícios com o mesmo movimento não entram no mesmo treino se houver outra opção.
// Aparelhos "a confirmar" ficam de fora.
const PREFERENCIA = {
  peito: 'supino-maquina:reto chest-press-inclinado:inclinado crucifixo-maquina:abrir chest-press-articulado:reto fly-simplifit:abrir chest-press-simplifit:reto decline-press:declinado supino-ajustavel:inclinado split-push:reto supino-super-inclinado:inclinado crucifixo-deitado:abrir supino-halteres:reto supino-barra:reto',
  costas: 'pulldown:puxada seated-row-neutra:remada puxada-remada:puxada low-row:remada remada-simplifit:remada remada-triangulo:remada pullover-articulado:pullover super-lat:puxada remada-cavalinho:remada puxada-triangulo:puxada remada-halter:remada pulldown-movel:puxada',
  ombros: 'desenvolvimento-maquina:empurrar elevacao-lateral-maquina:lateral face-pull:posterior desenvolvimento-halteres:empurrar elevacao-lateral-halteres:lateral',
  biceps: 'rosca-scott:scott rosca-alternada:alternada rosca-concentrada:concentrada rosca-martelo:martelo rosca-direta-curvada:direta rosca-polia-corda:martelo',
  triceps: 'triceps-corda:polia extensao-triceps:extensao triceps-press-simplifit:extensao dip-maquina:mergulho triceps-levelgym:frances seated-dip:mergulho triceps-barra:polia triceps-frances:frances',
  quadriceps: 'leg-45:legpress extensora:extensao hack-squat:agachamento leg-reto:legpress agachamento-maquina:agachamento hack-45:agachamento agachamento-taca:agachamento leg-declinado:legpress leg-vertical:legpress leg-corpo-movel:legpress hack-smith:agachamento agachamento-smith:agachamento afundo-halteres:afundo subida-caixa:afundo agachamento-livre:agachamento hack-livre:agachamento',
  posterior: 'mesa-flexora:flexao cadeira-flexora:flexao stiff-halteres:stiff flexora-em-pe:flexao stiff-barra:stiff',
  gluteos: 'pelvica-maquina:pelvica coice-maquina:coice terra-maquina:terra pelvica-articulada:pelvica coice-polia:coice terra-hexagonal:terra',
  abdutores: 'abdutora-cadeira:cadeira abdutora-em-pe:empe abdutora-esticada:frente',
  adutores: 'adutora-cadeira:cadeira adutora-esticada:frente',
  panturrilha: 'panturrilha-maquina:maquina panturrilha-step:step',
  abdomen: 'abdominal-maquina:flexao rotacao-tronco:rotacao prancha:prancha abdominal-levelgym:flexao abdominal-solo:flexao',
  cardio: 'esteira:esteira eliptico:eliptico bicicleta:bicicleta escada:escada remo:remo esteira-curva:esteira bicicleta-ventoinha:bicicleta'
};

// Pesos livres e movimentos mais técnicos: não entram para iniciantes nem menores de 18.
const TECNICOS = ['agachamento-livre', 'hack-livre', 'supino-barra', 'stiff-barra', 'terra-hexagonal',
  'remada-cavalinho', 'desenvolvimento-halteres'];
// Quem não é iniciante começa o treino por estes, quando o grupo aparece.
const PRIMEIRO_PARA_EXPERIENTES = ['supino-barra', 'agachamento-livre', 'stiff-barra'];

// Exercícios parados ou carregando peso: anotados em segundos, não em repetições.
const EM_SEGUNDOS = ['prancha', 'prancha-lateral', 'prancha-anilha', 'canoa', 'agachamento-parede',
  'suspensao-barra', 'caminhada-fazendeiro'];

function prescricao(perfil, exercicio) {
  const tabela = {
    massa: { reps: '8 a 12', descanso: 90 },
    forca: perfil.experiencia === 'iniciante' || perfil.idade < 18
      ? { reps: '8 a 10', descanso: 120 }
      : { reps: '4 a 6', descanso: 150 },
    emagrecer: { reps: '12 a 15', descanso: 45 },
    saude: { reps: '10 a 15', descanso: 60 }
  };
  if (EM_SEGUNDOS.includes(exercicio.id)) return { reps: '20 a 40 segundos', descanso: 60 };
  const { reps, descanso } = tabela[perfil.objetivo];
  return { reps, descanso: perfil.descanso === 'curto' ? Math.round(descanso * 0.7 / 15) * 15
    : perfil.descanso === 'longo' ? descanso + 30 : descanso };
}

// Volume conforme o tempo livre. Rotina corrida tira 15 minutos da conta.
function volume(perfil) {
  const tempo = Math.max(30, perfil.minutos - (perfil.rotina === 'corrida' ? 15 : 0));
  const cardio = (tempo <= 30 ? 5 : tempo <= 45 ? 8 : tempo <= 60 ? 12 : 15)
    + (perfil.objetivo === 'emagrecer' ? 5 : 0);
  const ajuste = { nao: 0, pouco: Math.round(cardio / 2), muito: cardio + 10 };
  return { vagas: tempo <= 30 ? 5 : 6, series: Number(perfil.series) || (tempo <= 30 ? 2 : 3),
    cardio: ajuste[perfil.cardio] ?? cardio };
}

// Um exercício é permitido se não exige uma articulação incômoda e não foi marcado.
function permitido(perfil, exercicio) {
  return !perfil.evitar.includes(exercicio.id)
    && !exercicio.estresse.some((a) => perfil.desconfortos.includes(a));
}

// Exercícios de um grupo que esta pessoa pode fazer, em ordem de preferência.
function candidatosDoGrupo(perfil, porId, grupo) {
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  const lista = PREFERENCIA[grupo].split(' ').map((item) => {
    const [id, movimento] = item.split(':');
    return { e: porId.get(id), movimento };
  }).filter(({ e }) => e && e.status !== 'a_confirmar' && permitido(perfil, e)
    && !(cuidado && TECNICOS.includes(e.id)));
  // Favoritos que não estão na lista de preferência também entram.
  const favoritos = perfil.favoritos ?? [];
  for (const id of favoritos) {
    const e = porId.get(id);
    if (e && e.g === grupo && !lista.some((c) => c.e === e) && permitido(perfil, e) && !(cuidado && ehTecnico(e))) {
      lista.push({ e, movimento: e.padrao });
    }
  }
  // Primeiro os favoritos; depois o tipo de equipamento preferido; depois a ordem normal.
  const peso = ({ e }) => (favoritos.includes(e.id) ? 0 : 8)
    + (!perfil.equipamento || (perfil.equipamento === 'livres') === pesoLivre(e) ? 0 : 4)
    + (!cuidado && PRIMEIRO_PARA_EXPERIENTES.includes(e.id) ? 0 : 1);
  return lista.sort((a, b) => peso(a) - peso(b));
}

const pesoLivre = (e) => /halter|barra|anilha|kettlebell/i.test(e.eq) && !/smith|m[aá]quina|polia/i.test(e.eq);

// Músculos prioritários ganham uma vaga a mais nos dias em que já aparecem.
function comPrioridade(perfil, texto, vagas) {
  const todos = texto.split(' ');
  const grupos = todos.slice(0, vagas);
  const prioridades = [perfil.prioridade, perfil.prioridade2].filter(Boolean);
  const quantos = (g) => grupos.filter((x) => x === g).length;
  for (const p of prioridades) {
    if (!todos.includes(p)) continue;
    const cede = grupos.filter((g) => !prioridades.includes(g) && quantos(g) > 1).sort((a, b) => quantos(b) - quantos(a))[0];
    if (cede) grupos[grupos.lastIndexOf(cede)] = p;
  }
  return grupos;
}

// Padrões de movimento próximos; vem da biblioteca (dados/exercicios.json).
let parecidos = {};

// Todas as trocas possíveis para um exercício, separadas em dois níveis:
// "iguais" são os similares do banco (mesmo músculo e movimento, outro equipamento);
// "proximos" trabalham o músculo de um jeito parecido.
// Exercícios "soBanco" (calistenia) nunca são oferecidos.
const ehTecnico = (e) => e.tecnico || TECNICOS.includes(e.id);

function substitutos(perfil, exercicios, id, jaNoTreino) {
  const atual = exercicios.find((e) => e.id === id);
  if (!atual) return { iguais: [], proximos: [] };
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  const ordemCardio = ['esteira', 'remo', 'bicicleta', 'eliptico', 'escada', 'esteira-curva', 'bicicleta-ventoinha'];
  // Primeiro os que o gerador de treinos prefere; os demais do banco vêm depois.
  const posicao = (e) => {
    const i = atual.g === 'cardio'
      ? ordemCardio.indexOf(e.id)
      : PREFERENCIA[e.g].split(' ').findIndex((p) => p.split(':')[0] === e.id);
    return i < 0 ? 999 : i;
  };
  const emOrdem = (lista) => lista.sort((a, b) => posicao(a) - posicao(b));
  const possiveis = exercicios.filter((e) => e.id !== id && !e.soBanco && !jaNoTreino.includes(e.id)
    && e.status !== 'a_confirmar' && permitido(perfil, e) && !(cuidado && ehTecnico(e)));
  const iguais = emOrdem(possiveis.filter((e) => atual.similares.includes(e.id)));
  const proximos = [atual.padrao, ...(parecidos[atual.padrao] ?? [])].flatMap((padrao) =>
    emOrdem(possiveis.filter((e) => e.padrao === padrao && !iguais.includes(e))));
  return { iguais, proximos };
}

function gerarPlano(perfil, exercicios) {
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  const jaUsados = new Map(); // quantas vezes cada exercício apareceu na semana
  const { vagas, series, cardio } = volume(perfil);

  const candidatos = (grupo) => candidatosDoGrupo(perfil, porId, grupo);

  const treinos = DIVISOES[perfil.divisao].map(([titulo, texto], indice) => {
    const grupos = comPrioridade(perfil, texto, vagas);
    const escolhidos = [];
    const movimentos = new Set();

    const escolher = (grupo) => {
      const livres = candidatos(grupo).filter((c) => !escolhidos.includes(c.e));
      if (!livres.length) return false;
      // Menos repetido na semana primeiro; entre iguais, vale a ordem de preferência.
      const nota = (c) => (movimentos.has(grupo + c.movimento) ? 100 : 0) + (jaUsados.get(c.e.id) || 0);
      const melhor = livres.reduce((a, b) => (nota(b) < nota(a) ? b : a));
      escolhidos.push(melhor.e);
      movimentos.add(grupo + melhor.movimento);
      jaUsados.set(melhor.e.id, (jaUsados.get(melhor.e.id) || 0) + 1);
      return true;
    };

    // Sem opção no grupo da vaga, usa outro grupo do mesmo treino.
    for (const grupo of grupos) {
      if (!escolher(grupo)) [...new Set(grupos)].some(escolher);
    }

    // Se os desconfortos deixaram o dia quase vazio, completa até 3 com outros
    // músculos que não usam a parte marcada.
    let completado = false;
    for (const grupo of 'abdomen panturrilha abdutores adutores posterior gluteos quadriceps costas ombros biceps triceps peito'.split(' ')) {
      if (escolhidos.length >= 3) break;
      if (escolher(grupo)) completado = true;
    }

    const itens = escolhidos.map((e) => ({ id: e.id, series, ...prescricao(perfil, e) }));
    const aerobicos = candidatos('cardio');
    if (aerobicos.length && cardio) {
      const preferido = aerobicos.find((c) => c.e.id === perfil.aparelho);
      itens.push({ id: (preferido ?? aerobicos[indice % aerobicos.length]).e.id, minutos: cardio });
    }
    return {
      letra: 'ABCDE'[indice],
      titulo,
      itens,
      incompleto: escolhidos.length < grupos.length,
      completado
    };
  });

  return { geradoEm: new Date().toISOString(), treinos };
}

// Desenho pequeno ao lado do nome; sem ilustração, um halter.
function miniatura(exercicio) {
  if (exercicio?.imagem) {
    const img = document.createElement('img');
    img.src = exercicio.imagem.at(-1);
    img.alt = '';
    img.loading = 'lazy';
    img.className = 'miniatura';
    return img;
  }
  const caixa = criar('span', '', 'miniatura');
  caixa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M6 7v10M6 12h12M18 7v10M21 10v4"/></svg>';
  return caixa;
}

// ---------- Cartões na tela Início ----------
function criar(tag, texto, classe) {
  const elemento = document.createElement(tag);
  if (texto) elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function mostrarPlano(plano, perfil, exercicios) {
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  const total = plano.treinos.length;

  const ordem = plano.treinos.map((t) => t.letra).join(', ');
  const avisos = [perfil.dias < total
    ? `Você treina ${perfil.dias} dia(s) por semana: siga a ordem ${ordem} continuando de onde parou.`
    : `Siga a ordem ${ordem} e depois recomece.`];
  if (perfil.idade < 18) avisos.push('Treine com o acompanhamento de um professor e não use cargas máximas.');
  if (!plano.personalizado && (perfil.desconfortos.length || perfil.evitar.length || perfil.detalhes)) {
    avisos.push('Os treinos evitam o que você marcou. Dor que persiste precisa ser avaliada por um profissional de saúde.');
  }
  if (plano.ia && plano.resumo) avisos.push('✨ IA: ' + plano.resumo);
  document.getElementById('avisos-treino').replaceChildren(...avisos.map((t) => criar('p', t, 'suave')));

  contexto = { plano, perfil, exercicios };
  document.getElementById('lista-treinos').replaceChildren(...plano.treinos.map((treino, indice) => {
    const cartao = criar('button', '', 'cartao treino');
    cartao.type = 'button';
    cartao.addEventListener('click', () => abrirTreino(indice));
    cartao.append(
      criar('span', treino.letra, 'letra'),
      criar('strong', treino.titulo),
      criar('span', `${treino.itens.length} exercícios`, 'suave'));
    return cartao;
  }));
  // sessao.js vem depois deste arquivo: espera tudo carregar antes de chamar.
  queueMicrotask(() => atualizarSessao());
}

let bibliotecaPronta = null;
function carregarBiblioteca() {
  bibliotecaPronta ??= fetch('dados/exercicios.json')
    .then((r) => r.json())
    .then((dados) => { parecidos = dados.parecidos; return dados.exercicios; })
    .catch((erro) => { bibliotecaPronta = null; throw erro; });
  return bibliotecaPronta;
}

// Mostra o plano guardado; cria um novo se não houver ou se as respostas mudaram.
async function atualizarTreinos(perfil, refazer) {
  try {
    const exercicios = await carregarBiblioteca();
    let plano = refazer ? null : await lerPlano();
    if (!plano) {
      plano = gerarPlano(perfil, exercicios);
      await salvarPlano(plano);
    }
    mostrarPlano(plano, perfil, exercicios);
    await atualizarProgresso();
  } catch (e) {
    console.error(e);
    document.getElementById('lista-treinos').replaceChildren(
      criar('p', 'Não consegui montar os treinos. Feche e abra o app.', 'aviso'));
  }
}

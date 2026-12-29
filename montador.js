// ---------- Treino personalizado e troca de exercício pelo banco ----------
const DIVISOES_MONTADOR = [
  ['A', 'Corpo inteiro (full body)', ['corpo inteiro']],
  ['AB', 'Superiores e inferiores', ['superiores', 'inferiores']],
  ['AB', 'Frente e trás do corpo', ['parte da frente', 'parte de trás']],
  ['ABC', 'Empurrar, puxar e pernas (PPL)', ['peito, ombros e tríceps', 'costas e bíceps', 'pernas']],
  ['ABC', 'Arnold', ['peito e costas', 'ombros e braços', 'pernas']],
  ['ABC', 'Três treinos de corpo inteiro', ['corpo inteiro 1', 'corpo inteiro 2', 'corpo inteiro 3']],
  ['ABCD', 'Superiores e inferiores, duas vezes', ['superiores 1', 'inferiores 1', 'superiores 2', 'inferiores 2']],
  ['ABCD', 'Por grupos musculares', ['peito e tríceps', 'costas e bíceps', 'pernas', 'ombros e abdômen']],
  ['ABCDE', 'Um grupo por dia', ['peito', 'costas', 'pernas', 'ombros', 'braços']],
  ['ABCDE', 'PPL + superiores e inferiores', ['peito, ombros e tríceps', 'costas e bíceps', 'pernas', 'superiores', 'inferiores']],
  ['ABCDEF', 'Empurrar, puxar e pernas, duas vezes', ['empurrar 1', 'puxar 1', 'pernas 1', 'empurrar 2', 'puxar 2', 'pernas 2']],
  ['ABCDEF', 'Um grupo por dia', ['peito', 'costas', 'frente da coxa', 'ombros', 'braços', 'posterior e glúteos']],
  ['ABCDEFG', 'Um treino para cada dia da semana', ['peito', 'costas', 'pernas', 'ombros', 'braços', 'glúteos', 'cardio e abdômen']]
];
const LETRAS = 'ABCDEFG';

const montador = document.getElementById('montador');
let rascunho = null; // { dias: [{ titulo, ids }], dia }

function guardarRascunho() {
  try { localStorage.setItem('rascunhoTreino', JSON.stringify(rascunho)); } catch (e) { /* sem armazenamento */ }
}
function lerRascunho() {
  try {
    const r = JSON.parse(localStorage.getItem('rascunhoTreino'));
    return Array.isArray(r?.dias) && r.dias.every((d) => Array.isArray(d.ids)) ? r : null;
  } catch (e) {
    return null;
  }
}
function apagarRascunho() {
  rascunho = null;
  try { localStorage.removeItem('rascunhoTreino'); } catch (e) { /* sem armazenamento */ }
}

// Por que este exercício pede atenção para esta pessoa (vazio = nada).
function cuidadosCom(perfil, e) {
  const motivos = e.estresse.filter((a) => perfil.desconfortos.includes(a))
    .map((a) => `força ${ARTICULACOES[a].toLowerCase()}, que você marcou`);
  if (perfil.evitar.includes(e.id)) motivos.push('você marcou para evitar');
  if (ehTecnico(e) && (perfil.experiencia === 'iniciante' || perfil.idade < 18)) {
    motivos.push('é técnico: peça ajuda a um professor');
  }
  return motivos;
}

function novoItem(perfil, e) {
  const { series, cardio } = volume(perfil);
  return e.g === 'cardio'
    ? { id: e.id, minutos: cardio || 10 }
    : { id: e.id, series, ...prescricao(perfil, e) };
}

function topoDoMontador(titulo, voltar) {
  const topo = criar('div', '', 'topo');
  topo.append(criar('h2', titulo),
    voltar ? botaoDe('Voltar', voltar) : botaoDe('Fechar', () => montador.close()));
  return topo;
}

function mostrarNoMontador(...partes) {
  montador.replaceChildren(...partes);
  montador.scrollTop = 0;
}

function escolherDivisao() {
  const continuar = [];
  if (rascunho) {
    continuar.push(botaoDe('Continuar o que eu estava montando', desenharDia, 'principal'));
  }
  if (contexto.plano.personalizado) {
    continuar.push(botaoDe('Editar meu treino personalizado atual', () => {
      rascunho = { dia: 0, dias: contexto.plano.treinos.map((t) => ({ titulo: t.titulo, ids: t.itens.map((i) => i.id) })) };
      guardarRascunho();
      desenharDia();
    }, 'largo'));
  }
  const opcoes = DIVISOES_MONTADOR.map(([letras, nome, titulos]) => {
    const botao = botaoDe('', () => {
      if (rascunho?.dias.some((d) => d.ids.length)
        && !confirm('Começar outro treino? O que você estava montando será apagado.')) return;
      rascunho = { dia: 0, dias: titulos.map((titulo) => ({ titulo, ids: [] })) };
      guardarRascunho();
      desenharDia();
    }, 'divisao');
    botao.append(criar('strong', letras), criar('span', nome), criar('small', `${titulos.length} treino(s)`, 'suave'));
    return botao;
  });
  mostrarNoMontador(topoDoMontador('Montar treino'), ...continuar,
    criar('p', 'Escolha a divisão. Depois você pode mudar o nome de cada dia.', 'suave'), ...opcoes);
}

function desenharDia() {
  const { exercicios } = contexto;
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  const dia = rascunho.dias[rascunho.dia];

  const abas = criar('div', '', 'abas-dias');
  abas.append(...rascunho.dias.map((d, i) => {
    const aba = botaoDe(`${LETRAS[i]} (${d.ids.length})`, () => { rascunho.dia = i; desenharDia(); });
    aba.setAttribute('aria-pressed', String(i === rascunho.dia));
    return aba;
  }));

  const nome = criar('label', `Nome do treino ${LETRAS[rascunho.dia]}`);
  const entrada = document.createElement('input');
  entrada.value = dia.titulo;
  entrada.maxLength = 40;
  entrada.addEventListener('input', () => { dia.titulo = entrada.value; guardarRascunho(); });
  nome.append(entrada);

  const lista = criar('ol', '', 'editor-itens');
  lista.append(...dia.ids.map((id, i) => {
    const linha = criar('li');
    const titulo = porId.get(id)?.nome ?? id;
    const subir = botaoDe('↑', () => {
      [dia.ids[i - 1], dia.ids[i]] = [dia.ids[i], dia.ids[i - 1]];
      guardarRascunho();
      desenharDia();
    });
    subir.disabled = i === 0;
    subir.setAttribute('aria-label', `Subir ${titulo}`);
    const tirar = botaoDe('Tirar', () => { dia.ids.splice(i, 1); guardarRascunho(); desenharDia(); });
    const botoes = criar('div', '', 'botoes-item');
    botoes.append(subir, tirar);
    linha.append(criar('strong', titulo), botoes);
    return linha;
  }));

  const salvar = botaoDe('Salvar meu treino', salvarPersonalizado, 'largo');
  mostrarNoMontador(topoDoMontador('Montar treino', escolherDivisao), abas, nome,
    dia.ids.length ? lista : criar('p', 'Nenhum exercício neste dia ainda.', 'suave'),
    botaoDe('+ Adicionar exercícios', escolherExercicios, 'principal'), salvar);
}

function escolherExercicios() {
  const { exercicios, perfil } = contexto;
  const dia = rascunho.dias[rascunho.dia];

  const busca = document.createElement('input');
  busca.type = 'search';
  busca.placeholder = 'Buscar exercício';
  busca.setAttribute('aria-label', 'Buscar exercício');
  const grupo = document.createElement('select');
  grupo.setAttribute('aria-label', 'Grupo muscular');
  grupo.append(new Option('Todos os músculos', ''), ...Object.entries(GRUPOS).map(([v, t]) => new Option(t, v)));

  const total = criar('p', '', 'suave');
  const pronto = botaoDe('', desenharDia, 'principal pronto');
  const contar = () => { pronto.textContent = `Pronto (${dia.ids.length} no treino ${LETRAS[rascunho.dia]})`; };

  const linhas = [...exercicios].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((e) => {
    const linha = criar('li');
    const botao = botaoDe('', () => {
      const i = dia.ids.indexOf(e.id);
      if (i < 0) dia.ids.push(e.id);
      else dia.ids.splice(i, 1);
      botao.setAttribute('aria-pressed', String(i < 0));
      guardarRascunho();
      contar();
    }, 'item');
    botao.setAttribute('aria-pressed', String(dia.ids.includes(e.id)));
    const cuidados = cuidadosCom(perfil, e);
    botao.append(miniatura(e), criar('span', e.nome, 'nome'),
      criar('small', `${GRUPOS[e.g]} · ${e.eq}${cuidados.length ? ` · ⚠ ${cuidados.join('; ')}` : ''}`, 'suave'));
    linha.append(botao);
    linha.dataset.busca = semAcento(e.nome);
    linha.dataset.grupo = e.g;
    return linha;
  });

  const filtrar = () => {
    const palavras = semAcento(busca.value).split(/\s+/).filter(Boolean);
    let achados = 0;
    for (const linha of linhas) {
      linha.hidden = (grupo.value && linha.dataset.grupo !== grupo.value)
        || !palavras.every((p) => linha.dataset.busca.includes(p));
      if (!linha.hidden) achados++;
    }
    total.textContent = achados ? `${achados} exercício(s)` : 'Nenhum exercício com esse nome.';
  };
  busca.addEventListener('input', filtrar);
  grupo.addEventListener('change', filtrar);

  const lista = criar('ul', '', 'escolha-itens');
  lista.append(...linhas);
  contar();
  filtrar();
  mostrarNoMontador(topoDoMontador(`Treino ${LETRAS[rascunho.dia]}`, desenharDia), busca, grupo, total, lista, pronto);
}

async function salvarPersonalizado() {
  const vazio = rascunho.dias.findIndex((d) => !d.ids.length);
  if (vazio >= 0) {
    rascunho.dia = vazio;
    desenharDia();
    alert(`O treino ${LETRAS[vazio]} está sem exercícios.`);
    return;
  }
  if (!confirm('Trocar seu treino atual por este? As cargas anotadas continuam guardadas.')) return;
  const { exercicios, perfil } = contexto;
  const porId = new Map(exercicios.map((e) => [e.id, e]));
  const plano = {
    geradoEm: new Date().toISOString(),
    personalizado: true,
    treinos: rascunho.dias.map((d, i) => ({
      letra: LETRAS[i],
      titulo: d.titulo.trim() || `treino ${LETRAS[i]}`,
      itens: d.ids.filter((id) => porId.has(id)).map((id) => {
        // Exercício que já estava no treino mantém suas séries.
        const antigo = contexto.plano.treinos.flatMap((t) => t.itens).find((x) => x.id === id);
        return antigo ? { ...antigo } : novoItem(perfil, porId.get(id));
      })
    }))
  };
  try {
    await salvarPlano(plano);
  } catch (e) {
    alert('Não foi possível salvar o treino.');
    return;
  }
  apagarRascunho();
  mostrarPlano(plano, perfil, exercicios);
  montador.close();
  location.hash = 'inicio';
  await atualizarProgresso();
}

document.getElementById('botao-montar').addEventListener('click', () => {
  if (!contexto) { alert('Responda o questionário primeiro.'); return; }
  rascunho ??= lerRascunho();
  escolherDivisao();
  montador.showModal();
});

// ---------- Colocar um exercício do banco no lugar de outro ----------
const areaTroca = document.getElementById('modo-troca');
let entrando = null; // exercício escolhido no banco

function sairDaTroca() {
  entrando = null;
  areaTroca.hidden = true;
  areaTroca.replaceChildren();
  document.getElementById('tela-inicio').classList.remove('trocando');
}

function comecarTroca(exercicio) {
  entrando = exercicio;
  document.getElementById('tela-inicio').classList.add('trocando');
  areaTroca.hidden = false;
  desenharTroca();
  if (location.hash === '#inicio') scrollTo(0, 0);
  else location.hash = 'inicio';
}

function desenharTroca(abertoAntes = -1) {
  const { plano, exercicios } = contexto;
  const porId = new Map(exercicios.map((e) => [e.id, e]));

  const faixa = criar('div', '', 'cartao faixa-troca');
  faixa.append(criar('p', 'Substituindo', 'patente'), criar('h2', `Entra: ${entrando.nome}`),
    criar('p', 'Abra um dia e toque no exercício que vai sair.'),
    botaoDe('Cancelar', sairDaTroca, 'largo'));

  const dias = plano.treinos.map((treino, indice) => {
    const caixa = criar('details', '', 'cartao dia-troca');
    caixa.open = indice === abertoAntes;
    const jaTem = treino.itens.some((i) => i.id === entrando.id);
    const resumo = criar('summary', `Treino ${treino.letra}: ${treino.titulo}`);
    const lista = criar('ol', '', 'lista-treino');
    lista.append(...treino.itens.map((item, posicao) => {
      const linha = criar('li');
      const botao = botaoDe('', () => confirmarTroca(indice, posicao), 'item');
      botao.disabled = jaTem;
      botao.append(miniatura(porId.get(item.id)),
        criar('span', porId.get(item.id)?.nome ?? item.id, 'nome'),
        criar('small', 'Tirar este', 'suave'));
      linha.append(botao);
      return linha;
    }));
    caixa.append(resumo);
    if (jaTem) caixa.append(criar('p', 'Este treino já tem esse exercício.', 'suave'));
    caixa.append(lista);
    return caixa;
  });
  areaTroca.replaceChildren(faixa, ...dias);
}

async function confirmarTroca(indice, posicao) {
  const { plano, perfil, exercicios } = contexto;
  const treino = plano.treinos[indice];
  const sai = exercicios.find((e) => e.id === treino.itens[posicao].id);
  const cuidados = cuidadosCom(perfil, entrando);
  const atencao = cuidados.length ? `\n\nAtenção: ${cuidados.join('; ')}.` : '';
  if (!confirm(`Treino ${treino.letra}: sai "${sai?.nome ?? 'exercício'}" e entra "${entrando.nome}".${atencao}`)) return;
  const copia = structuredClone(plano);
  copia.treinos[indice].itens[posicao] = novoItem(perfil, entrando);
  try {
    await salvarPlano(copia);
  } catch (e) {
    alert('Não foi possível salvar a troca.');
    return;
  }
  sairDaTroca();
  mostrarPlano(copia, perfil, exercicios);
  abrirTreino(indice);
}

// Sair do Início cancela a troca.
addEventListener('hashchange', () => {
  if (entrando && location.hash !== '#inicio') sairDaTroca();
});

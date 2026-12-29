// ---------- Questionário ----------
const ARTICULACOES = { punho: 'Punho', cotovelo: 'Cotovelo', ombro: 'Ombro', pescoco: 'Pescoço',
  lombar: 'Lombar (parte baixa das costas)', quadril: 'Quadril', joelho: 'Joelho', tornozelo: 'Tornozelo' };
const GRUPOS = { peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps',
  quadriceps: 'Frente da coxa', posterior: 'Posterior da coxa', gluteos: 'Glúteos', abdutores: 'Abdutores',
  adutores: 'Adutores', panturrilha: 'Panturrilha', abdomen: 'Abdômen', cardio: 'Cardio' };

const formulario = document.getElementById('questionario');
const passos = formulario.querySelectorAll('.passo');
let passoAtual = 0;
let perfilAtual = null;

function criarCaixa(nome, valor, rotulo) {
  const linha = document.createElement('label');
  linha.className = 'caixa';
  const caixa = document.createElement('input');
  caixa.type = 'checkbox';
  caixa.name = nome;
  caixa.value = valor;
  linha.append(caixa, rotulo);
  return linha;
}

function montarDesconfortos() {
  const lista = document.getElementById('lista-articulacoes');
  for (const [valor, rotulo] of Object.entries(ARTICULACOES)) {
    lista.append(criarCaixa('desconfortos', valor, rotulo));
  }
}

async function montarExercicios(idDaLista = 'lista-exercicios', nome = 'evitar') {
  const destino = document.getElementById(idDaLista);
  const exercicios = await carregarBiblioteca();
  for (const [grupo, titulo] of Object.entries(GRUPOS)) {
    const doGrupo = exercicios.filter((e) => e.g === grupo && !e.soBanco);
    if (!doGrupo.length) continue;
    const cabecalho = document.createElement('h3');
    cabecalho.textContent = titulo;
    destino.append(cabecalho, ...doGrupo.map((e) => criarCaixa(nome, e.id, e.nome)));
  }
}

function mostrarPasso(numero) {
  passoAtual = numero;
  passos.forEach((p, i) => { p.hidden = i !== numero; });
  document.getElementById('contador-passo').textContent = `Passo ${numero + 1} de ${passos.length}`;
  document.getElementById('restaurar-inicial').hidden = numero !== 0 || Boolean(perfilAtual);
  document.getElementById('botao-voltar').hidden = numero === 0 && !perfilAtual;
  document.getElementById('botao-voltar').textContent = numero === 0 ? 'Cancelar' : 'Voltar';
  document.getElementById('botao-avancar').textContent = numero === passos.length - 1 ? 'Salvar' : 'Continuar';
  scrollTo(0, 0);
}

// Aceita "70,5" ou "70.5".
const numero = (texto) => Number(String(texto).trim().replace(',', '.'));
// Aceita altura em centímetros (170) ou em metros (1,70).
const emCentimetros = (texto) => { const n = numero(texto); return n > 0 && n < 3 ? Math.round(n * 100) : n; };

function validarPasso() {
  const { nome, peso, altura } = formulario.elements;
  if (passoAtual === 0) {
    nome.setCustomValidity(nome.value.trim() ? '' : 'Escreva seu nome.');
    const kg = numero(peso.value);
    peso.setCustomValidity(kg >= 25 && kg <= 350 ? '' : 'Peso em quilos, entre 25 e 350.');
    const cm = emCentimetros(altura.value);
    altura.setCustomValidity(cm >= 100 && cm <= 250 ? '' : 'Altura entre 100 e 250 cm (ou 1,00 a 2,50 m).');
  }
  return [...passos[passoAtual].querySelectorAll('input, select, textarea')].every((c) => c.reportValidity());
}

function lerFormulario() {
  const dados = new FormData(formulario);
  return {
    nome: dados.get('nome').trim(),
    idade: Number(dados.get('idade')),
    sexo: dados.get('sexo'),
    peso: numero(dados.get('peso')),
    altura: emCentimetros(dados.get('altura')),
    objetivo: dados.get('objetivo'),
    // "zero" (menos de 3 meses) conta como iniciante; "comecando" guarda a diferença.
    experiencia: dados.get('experiencia') === 'zero' ? 'iniciante' : dados.get('experiencia'),
    comecando: dados.get('experiencia') === 'zero',
    sono: dados.get('sono'),
    esporte: dados.get('esporte'),
    prioridade2: dados.get('prioridade2'),
    equipamento: dados.get('equipamento'),
    series: dados.get('series'),
    descanso: dados.get('descanso'),
    cardio: dados.get('cardio'),
    aparelho: dados.get('aparelho'),
    favoritos: dados.getAll('favoritos'),
    dias: Number(dados.get('dias')),
    minutos: Number(dados.get('minutos')),
    rotina: dados.get('rotina'),
    divisao: dados.get('divisao'),
    desconfortos: dados.getAll('desconfortos'),
    evitar: dados.getAll('evitar'),
    detalhes: dados.get('detalhes').trim(),
    prioridade: dados.get('prioridade'),
    atualizadoEm: new Date().toISOString()
  };
}

function preencherFormulario(perfil) {
  formulario.reset();
  if (!perfil) return;
  for (const campo of formulario.elements) {
    if (!campo.name || !(campo.name in perfil)) continue;
    if (campo.type === 'checkbox') campo.checked = perfil[campo.name].includes(campo.value);
    else campo.value = perfil[campo.name];
  }
  // Quem respondeu antes de existir "menos de 3 meses" escolhe de novo.
  if (perfil.experiencia === 'iniciante') formulario.elements.experiencia.value = perfil.comecando === undefined ? '' : perfil.comecando ? 'zero' : 'iniciante';
}

function abrirQuestionario() {
  preencherFormulario(perfilAtual);
  document.body.classList.add('respondendo');
  formulario.hidden = false;
  mostrarPasso(0);
}

function fecharQuestionario() {
  formulario.hidden = true;
  document.body.classList.remove('respondendo');
  mostrarTela();
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!validarPasso()) return;
  if (passoAtual < passos.length - 1) { mostrarPasso(passoAtual + 1); return; }
  const erro = document.getElementById('erro-salvar');
  erro.hidden = true;
  const perfil = lerFormulario();
  // Os treinos só são montados de novo se mudar algo que afeta o treino.
  const afeta = (p) => JSON.stringify([p.objetivo, p.experiencia, p.minutos, p.rotina, p.divisao,
    [...p.desconfortos].sort(), [...p.evitar].sort(), p.idade < 18,
    p.prioridade ?? '', p.detalhes ?? '',
    ...['prioridade2', 'equipamento', 'series', 'descanso', 'cardio', 'aparelho', 'sono', 'esporte'].map((c) => p[c] ?? ''),
    [...(p.favoritos ?? [])].sort()]);
  const refazer = !perfilAtual || afeta(perfil) !== afeta(perfilAtual);
  if (perfilAtual && refazer
    && !confirm('Essa mudança monta seus treinos de novo e desfaz trocas, edições e o treino personalizado. Continuar?')) return;
  try {
    await salvarPerfil(perfil);
  } catch (e) {
    erro.hidden = false;
    return;
  }
  // Pede ao navegador para não apagar os dados quando faltar espaço.
  navigator.storage?.persist?.();
  perfilAtual = perfil;
  mostrarPerfil(perfil);
  await atualizarTreinos(perfil, refazer);
  fecharQuestionario();
  if (refazer && conta.ler()) montarComIA(true);
});
// Limpa os avisos de erro assim que a pessoa corrige o campo.
formulario.addEventListener('input', (e) => e.target.setCustomValidity?.(''));
document.getElementById('botao-voltar').addEventListener('click', () => {
  if (passoAtual > 0) mostrarPasso(passoAtual - 1);
  else fecharQuestionario();
});
document.getElementById('botao-refazer').addEventListener('click', abrirQuestionario);

// ---------- Mostrar o que foi respondido ----------
function mostrarPerfil(perfil) {
  atualizarEu();
  const imc = calcularImc(perfil);
  document.getElementById('saudacao').textContent = `Olá, ${perfil.nome}!`;
  document.getElementById('imc-valor').textContent = imc.valor.toFixed(1).replace('.', ',');
  document.getElementById('imc-classe').textContent = imc.classe;
  document.getElementById('imc-nota').textContent = imc.menor
    ? 'Classificação aproximada da OMS para sua idade e sexo. Como você tem menos de 18 anos, treine com o acompanhamento de um professor.'
    : 'O IMC é só uma referência: ele não diferencia músculo de gordura.';
  document.getElementById('aviso-dor').hidden = !(perfil.desconfortos.length || perfil.evitar.length || perfil.detalhes);

  const rotulo = (campo) => formulario.querySelector(`[name="${campo}"] option[value="${perfil[campo]}"]`).textContent;
  const linhas = [
    ['Idade', `${perfil.idade} anos`],
    ['Peso', `${String(perfil.peso).replace('.', ',')} kg`],
    ['Altura', `${perfil.altura} cm`],
    ['Objetivo', rotulo('objetivo')],
    ['Tempo de treino', perfil.experiencia !== 'iniciante' ? rotulo('experiencia')
      : perfil.comecando === undefined ? 'Menos de 6 meses' : perfil.comecando ? 'Menos de 3 meses' : 'De 3 a 6 meses'],
    ['Dias por semana', String(perfil.dias)],
    ['Tempo por treino', rotulo('minutos')],
    ['Rotina', rotulo('rotina')],
    ['Divisão', perfil.divisao],
    ['Prioridade', [perfil.prioridade, perfil.prioridade2].map((p) => GRUPOS[p]).filter(Boolean).join(' e ') || 'Nenhuma'],
    ['Desconfortos', perfil.desconfortos.map((d) => ARTICULACOES[d]).join(', ') || 'Nenhum']
  ];
  document.getElementById('resumo').replaceChildren(...linhas.flatMap(([nome, valor]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = nome;
    dd.textContent = valor;
    return [dt, dd];
  }));
}

async function iniciar() {
  montarDesconfortos();
  try {
    await montarExercicios();
    await montarExercicios('lista-favoritos', 'favoritos');
  } catch (e) {
    document.getElementById('lista-exercicios').textContent = 'Não foi possível carregar a lista agora.';
  }
  try {
    perfilAtual = await lerPerfil() || null;
  } catch (e) {
    document.getElementById('saudacao').textContent = 'Não consegui ler seus dados. Feche e abra o app.';
    return;
  }
  if (perfilAtual) {
    mostrarPerfil(perfilAtual);
    await atualizarTreinos(perfilAtual, false);
  } else {
    abrirQuestionario();
  }
}
iniciar();

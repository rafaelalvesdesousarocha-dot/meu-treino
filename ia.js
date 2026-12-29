// ---------- IA: monta os treinos e sugere trocas ----------
// O app manda só o necessário para a função "treinador" no servidor. A IA só pode escolher
// entre exercícios já filtrados aqui (desconfortos, menores e iniciantes), e a resposta é conferida.

function aceitaIA() {
  if (localStorage.getItem('iaAceita')) return true;
  const sim = confirm('Para usar a IA, o app envia ao servidor: seu objetivo, tempo de treino, músculo prioritário, '
    + 'suas preferências (equipamento, favoritos, outro esporte, sono), o texto que você escreveu em "Quer explicar?" e os exercícios possíveis para você. '
    + 'Nome, peso, altura, idade e fotos não são enviados. A resposta vem de uma inteligência artificial '
    + '(Cloudflare) e pode errar. Pode enviar?');
  if (sim) localStorage.setItem('iaAceita', '1');
  return sim;
}

async function pedirIA(corpo) {
  const eu = await acesso();
  if (!eu) throw Object.assign(new Error('login'), { status: 401 });
  return pedir('/functions/v1/treinador', { metodo: 'POST', corpo, token: eu.token });
}

function erroDaIA(e) {
  if (e.status === 401) return 'Entre com o Google na aba Amigos para usar a IA.';
  if (e.status === 429) return 'O limite grátis de hoje acabou. Tente de novo amanhã.';
  if (!navigator.onLine) return 'Sem internet. Os treinos continuam como estão.';
  return 'A IA não respondeu direito agora. Tente de novo daqui a pouco.';
}

function gostos(perfil) {
  const partes = [];
  if (perfil.equipamento) partes.push(perfil.equipamento === 'livres' ? 'prefere halteres e barras' : 'prefere maquinas e polias');
  if (perfil.esporte) partes.push('tambem pratica: ' + perfil.esporte);
  if (perfil.sono === 'pouco') partes.push('dorme menos de 6 horas');
  if (perfil.favoritos?.length) partes.push('favoritos (incluir se o dia permitir): ' + perfil.favoritos.join(', '));
  return partes.join('; ');
}

const sobreMim = (perfil) => ({
  objetivo: perfil.objetivo,
  experiencia: perfil.experiencia,
  prioridade: [perfil.prioridade, perfil.prioridade2].map((p) => GRUPOS[p]).filter(Boolean).join(' e '),
  detalhes: perfil.detalhes ?? '',
  gostos: gostos(perfil)
});

const paraIA = (e) => ({ id: e.id, nome: e.nome, musculo: e.g, movimento: e.padrao });

// Exercícios que a IA pode escolher para esta pessoa.
function liberadosParaIA(perfil, exercicios) {
  const cuidado = perfil.experiencia === 'iniciante' || perfil.idade < 18;
  // Rotação de ombro é aquecimento/reforço: não entra como exercício principal.
  return exercicios.filter((e) => e.g !== 'cardio' && !/^rotacao-(interna|externa)/.test(e.id) && !e.soBanco && e.status !== 'a_confirmar'
    && permitido(perfil, e) && !(cuidado && ehTecnico(e)));
}

// Troca os exercícios de força do plano das regras pelos escolhidos pela IA, dia a dia.
// Dia que vier errado fica como as regras montaram.
function aplicarRespostaDaIA(base, dias, resposta, liberados, perfil) {
  const porId = new Map(liberados.map((e) => [e.id, e]));
  let aproveitados = 0;
  const treinos = base.treinos.map((treino, i) => {
    const dia = dias[i];
    const escolha = (resposta?.treinos ?? []).find((t) => t.letra === dia.letra)?.itens;
    if (!Array.isArray(escolha)) return treino;
    const forca = treino.itens.filter((item) => !item.minutos);
    const ids = [...new Set(escolha)].filter((id) => dia.musculos.includes(porId.get(id)?.g));
    for (const item of forca) if (ids.length < dia.quantos && !ids.includes(item.id)) ids.push(item.id);
    ids.length = Math.min(ids.length, dia.quantos);
    const cobertos = new Set(ids.map((id) => porId.get(id)?.g));
    if (ids.length < dia.quantos || !forca.every((item) => cobertos.has(porId.get(item.id)?.g))) return treino;
    aproveitados++;
    const series = forca[0].series;
    return {
      ...treino,
      itens: [...ids.map((id) => ({ id, series, ...prescricao(perfil, porId.get(id)) })),
        ...treino.itens.filter((item) => item.minutos)]
    };
  });
  if (!aproveitados) throw new Error('resposta');
  return { ...base, treinos, ia: true, resumo: String(resposta.resumo ?? '').slice(0, 400) };
}

let iaOcupada = false;
async function montarComIA(automatico) {
  const aviso = document.getElementById('ia-aviso');
  const botao = document.getElementById('botao-ia');
  const dizer = (texto) => { aviso.textContent = texto; aviso.hidden = !texto; };
  if (iaOcupada || !contexto) return;
  if (!conta.ler()) { dizer('Entre com o Google na aba Amigos para usar a IA.'); return; }
  if (!automatico && !confirm('A IA vai montar treinos novos. Suas trocas, edições e o treino personalizado serão desfeitos. Continuar?')) return;
  if (!aceitaIA()) return;

  const { perfil, exercicios } = contexto;
  const antes = JSON.stringify(contexto.plano);
  iaOcupada = true;
  botao.disabled = true;
  dizer('A IA está montando seus treinos. Leva alguns segundos...');
  try {
    const base = gerarPlano(perfil, exercicios);
    const porId = new Map(exercicios.map((e) => [e.id, e]));
    const liberados = liberadosParaIA(perfil, exercicios);
    const dias = base.treinos.map((treino, i) => {
      const forca = treino.itens.filter((item) => !item.minutos);
      const musculos = new Set(forca.map((item) => porId.get(item.id).g));
      const doDia = DIVISOES[perfil.divisao][i][1].split(' ');
      for (const p of [perfil.prioridade, perfil.prioridade2]) if (doDia.includes(p)) musculos.add(p);
      return { letra: treino.letra, titulo: treino.titulo, quantos: forca.length, musculos: [...musculos] };
    });
    const usados = new Set(dias.flatMap((d) => d.musculos));
    // Ordem embaralhada: ajuda a IA a não escolher sempre os mesmos.
    const opcoes = liberados.filter((e) => usados.has(e.g)).map((e) => [Math.random(), e])
      .sort((a, b) => a[0] - b[0]).map(([, e]) => paraIA(e));
    const resposta = await pedirIA({ tipo: 'montar', ...sobreMim(perfil), dias, exercicios: opcoes });
    const plano = aplicarRespostaDaIA(base, dias, resposta, liberados, perfil);
    // Se os treinos foram mexidos enquanto a IA pensava, vale o que a pessoa fez.
    if (JSON.stringify(contexto.plano) !== antes) { dizer(''); return; }
    await salvarPlano(plano);
    mostrarPlano(plano, perfil, exercicios);
    await atualizarProgresso();
    dizer('Pronto! Treinos montados pela IA.');
  } catch (e) {
    console.error(e);
    dizer(erroDaIA(e));
  } finally {
    iaOcupada = false;
    botao.disabled = false;
  }
}

// Caixa dentro de "Substituir exercício": 3 sugestões olhando o treino inteiro.
function sugestoesDaIA(treino, item, opcoes) {
  const caixa = criar('div', '', 'sugestoes-ia');
  const botao = criar('button', '✨ Qual é o melhor para o meu treino?', 'ver-todas');
  botao.type = 'button';
  botao.addEventListener('click', async () => {
    const aviso = criar('p', '', 'suave');
    if (!conta.ler()) {
      aviso.textContent = 'Entre com o Google na aba Amigos para usar a IA.';
      caixa.replaceChildren(botao, aviso);
      return;
    }
    if (!aceitaIA()) return;
    botao.disabled = true;
    aviso.textContent = 'A IA está olhando seu treino...';
    caixa.replaceChildren(botao, aviso);
    try {
      const porId = new Map(contexto.exercicios.map((e) => [e.id, e]));
      const possiveis = opcoes.slice(0, 40);
      const resposta = await pedirIA({
        tipo: 'trocar',
        ...sobreMim(contexto.perfil),
        treino: treino.itens.filter((i) => i !== item && !i.minutos).map((i) => paraIA(porId.get(i.id))),
        sai: paraIA(porId.get(item.id)),
        exercicios: possiveis.map(({ e }) => paraIA(e))
      });
      const sugestoes = (resposta?.sugestoes ?? [])
        .map((s) => ({ e: possiveis.find((p) => p.e.id === s.id)?.e, motivo: String(s.motivo ?? '').slice(0, 200) }))
        .filter((s) => s.e).slice(0, 3);
      if (!sugestoes.length) throw new Error('resposta');
      caixa.replaceChildren(criar('h3', '✨ Sugestões da IA'), ...sugestoes.map(({ e, motivo }) => {
        const escolha = criar('button', '', 'sugestao');
        escolha.type = 'button';
        escolha.append(criar('strong', e.nome), criar('span', motivo, 'suave'));
        escolha.addEventListener('click', () => trocar(e.id));
        return escolha;
      }));
    } catch (e) {
      console.error(e);
      botao.disabled = false;
      aviso.textContent = erroDaIA(e);
    }
  });
  caixa.append(botao);
  return caixa;
}

document.getElementById('botao-ia').addEventListener('click', () => montarComIA(false));

// ---------- Quanto ainda resta hoje (aparece nas Configurações) ----------
async function mostrarLimiteIA() {
  if (location.hash !== '#config') return;
  const texto = document.getElementById('limite-ia');
  if (!conta.ler()) { texto.textContent = 'Entre com o Google na aba Amigos para usar a IA.'; return; }
  texto.textContent = 'Verificando…';
  try {
    const eu = await acesso();
    const resta = await pedir('/rest/v1/rpc/restante_ia', { metodo: 'POST', corpo: {}, token: eu.token });
    const usos = (n) => `${n} ${n === 1 ? 'uso' : 'usos'}`;
    texto.textContent = `Hoje você ainda tem ${usos(resta.meus)} de 10. Para todo mundo junto restam ${resta.todos} de 40.`;
  } catch (e) {
    console.error(e);
    texto.textContent = 'Não consegui ver o limite agora. Confira a internet.';
  }
}
addEventListener('hashchange', mostrarLimiteIA);
mostrarLimiteIA();

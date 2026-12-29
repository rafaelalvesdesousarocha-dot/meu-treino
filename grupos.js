// ---------- Grupos (dentro da aba Amigos). Usa as funções de amigos.js. ----------
const DESAFIOS = [[0, 'Nenhum'], [10, '10 dias'], [30, '30 dias'], [60, '60 dias']];
let avisoDeGrupos = '';

// Em que dia do desafio estamos (1 é o primeiro).
function diaDoDesafio(g) {
  const [ano, mes, dia] = g.comecou_em.split('-').map(Number);
  const hoje = new Date();
  return Math.round((new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - new Date(ano, mes - 1, dia)) / 86400000) + 1;
}

function situacaoDoDesafio(g) {
  const nome = g.tipo === 'especifico' || g.duelo ? 'Duelo' : 'Desafio';
  if (!g.desafio_dias) return 'Sem desafio';
  if (!g.comecou_em) return ` de ${g.desafio_dias} dias · ainda não começou`;
  const passados = diaDoDesafio(g);
  if (passados > g.desafio_dias) return ` de ${g.desafio_dias} dias encerrado`;
  return `: dia ${Math.max(passados, 1)} de ${g.desafio_dias}`;
}

// Faz uma mudança no servidor e redesenha a tela.
async function mudarGrupo(acao) {
  avisoDeGrupos = '';
  try {
    const eu = await acesso();
    if (eu) await acao(eu);
  } catch (e) {
    console.error(e);
    avisoDeGrupos = e.message === 'grupo_cheio' ? 'Esse grupo já está cheio (30 pessoas).'
      : e.message === 'muitos_grupos' ? 'Você já criou grupos demais (20).'
      : 'Não consegui agora. Confira a internet e tente de novo.';
  }
  await desenharAmigos();
}

// O grupo aberto fica no histórico, para o botão voltar do celular funcionar.
function abrirGrupo(id) {
  history.pushState({ grupo: id }, '');
  desenharAmigos();
  scrollTo(0, 0);
}

function cartaoDe(titulo, ...filhos) {
  const c = criar('div', '', 'cartao');
  if (titulo) c.append(criar('h2', titulo));
  c.append(...filhos);
  return c;
}

function avisoNaTela() {
  const aviso = criar('p', avisoDeGrupos, 'aviso');
  aviso.hidden = !avisoDeGrupos;
  aviso.setAttribute('role', 'status');
  avisoDeGrupos = '';
  return aviso;
}

// Devolve os cartões da parte "Grupos": a lista, ou o grupo que está aberto.
async function cartoesDeGrupos(eu, amigos) {
  const aberto = history.state?.grupo;
  if (aberto) {
    const grupo = await chamar('ver_grupo', { g: aberto }, eu);
    if (grupo) {
      await atualizarDuelos();
      await enviarTreinos();
      const exercicios = await carregarBiblioteca();
      const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
      return telaDoGrupo(grupo, eu, amigos, await chamar('ranking_do_grupo', { g: aberto }, eu), (id) => nomes.get(id) ?? id);
    }
    history.replaceState(null, '');
  }
  const [lista, duelos] = await Promise.all([chamar('meus_grupos', {}, eu), chamar('meus_duelos', {}, eu)]);
  const ids = new Set(duelos.map((d) => d.id));
  return listaDeGrupos(lista.map((g) => ({ ...g, duelo: ids.has(g.id) })));
}

function fotoDoGrupo(foto) {
  const img = criar('img', '', 'foto-amigo');
  img.src = foto;
  img.alt = 'Foto do grupo';
  return img;
}

// Só o líder muda. A foto é cortada em quadrado e reduzida.
const trocarFotoDoGrupo = (grupo, camera) => pedirFoto(camera, async (arquivo) => {
  const reduzida = await reduzirFoto(arquivo, 256, true);
  const nova = await new Promise((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(leitor.result);
    leitor.onerror = erro;
    leitor.readAsDataURL(reduzida);
  });
  await mudarGrupo((eu) => chamar('mudar_foto_grupo', { g: grupo.id, nova }, eu));
});

function listaDeGrupos(lista) {
  const cartoes = [];
  const convite = localStorage.getItem('conviteGrupo');
  if (convite) {
    const esquecer = () => localStorage.removeItem('conviteGrupo');
    cartoes.push(cartaoDe('Convite para grupo', criar('p', 'Você recebeu um link de grupo. Quer entrar?'),
      botaoDe('Entrar no grupo', () => { esquecer(); entrarPeloCodigo(convite); }, 'principal'),
      botaoDe('Agora não', () => { esquecer(); desenharAmigos(); }, 'largo')));
  }

  const convites = lista.filter((g) => g.convite);
  if (convites.length) {
    cartoes.push(cartaoDe(`Convites (${convites.length})`, ...convites.map((g) => {
      const caixa = criar('div', '', 'convite-grupo');
      const botoes = criar('div', '', 'opcoes');
      botoes.append(
        botaoDe('Aceitar', () => mudarGrupo((eu) => chamar('aceitar_grupo', { g: g.id }, eu)), 'principal sem-margem'),
        botaoDe('Recusar', () => mudarGrupo((eu) => chamar('sair_do_grupo', { g: g.id }, eu))));
      caixa.append(criar('strong', g.nome), criar('p', `Convite de ${g.nome_lider} · ${situacaoDoDesafio(g)}`, 'suave'), botoes);
      return caixa;
    })));
  }

  const meus = lista.filter((g) => !g.convite);
  const grupos = cartaoDe('Meus grupos', avisoNaTela());
  if (!meus.length) grupos.append(criar('p', 'Você ainda não tem nenhum grupo.', 'suave'));
  meus.forEach((g) => {
    const b = criar('button', '', 'treino grupo');
    b.type = 'button';
    const icone = g.foto ? fotoDoGrupo(g.foto) : criar('span', g.duelo ? '⚔️' : g.sou_lider ? '👑' : '👥', 'letra');
    b.append(icone, criar('strong', (g.foto && g.sou_lider ? '👑 ' : '') + g.nome),
      criar('span', `${g.pessoas} ${g.pessoas === 1 ? 'pessoa' : 'pessoas'} · ${situacaoDoDesafio(g)}`, 'suave'));
    b.addEventListener('click', () => abrirGrupo(g.id));
    grupos.append(b);
  });
  cartoes.push(grupos, formularioDeGrupo(), formularioDeCodigo());
  return cartoes;
}

function formularioDeGrupo() {
  const abrir = botaoDe('+ Criar novo grupo', () => { abrir.hidden = true; formulario.hidden = false; nome.focus(); }, 'principal');
  const formulario = criar('form');
  formulario.hidden = true;

  const rotuloNome = criar('label', 'Nome do grupo');
  const nome = document.createElement('input');
  nome.maxLength = 40;
  nome.required = true;
  nome.autocomplete = 'off';
  rotuloNome.append(nome);

  const rotuloTipo = criar('label', 'Tipo de grupo');
  const tipo = document.createElement('select');
  tipo.add(new Option('Geral (XP de todos os treinos)', 'geral'));
  tipo.add(new Option('Específico (duelo de força)', 'especifico'));
  rotuloTipo.append(tipo);

  const rotuloDesafio = criar('label', 'Desafio do grupo');
  const desafio = document.createElement('select');
  const duracoes = () => {
    const duelo = tipo.value === 'especifico';
    desafio.replaceChildren(...DESAFIOS.filter(([dias]) => !duelo || dias).map(([dias, texto]) => new Option(texto, dias)));
    rotuloDesafio.firstChild.textContent = duelo ? 'Duração do duelo' : 'Desafio do grupo';
  };
  tipo.addEventListener('change', duracoes);
  rotuloDesafio.append(desafio);
  duracoes();

  const criarBotao = criar('button', 'Criar grupo', 'principal');
  formulario.append(rotuloNome, rotuloTipo, rotuloDesafio, criarBotao);
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!nome.value.trim()) return nome.focus();
    criarBotao.disabled = true;
    mudarGrupo(async (eu) => {
      const funcao = tipo.value === 'especifico' ? 'criar_duelo' : 'criar_grupo';
      const id = await chamar(funcao, { nome_grupo: nome.value.trim(), dias: Number(desafio.value) }, eu);
      history.pushState({ grupo: id }, '');
    });
  });
  const c = cartaoDe('', abrir, formulario);
  return c;
}

function entrarPeloCodigo(codigo) {
  return mudarGrupo(async (eu) => {
    const id = await chamar('entrar_com_codigo', { codigo_grupo: codigo }, eu);
    if (id) history.pushState({ grupo: id }, '');
    else avisoDeGrupos = 'Não achei nenhum grupo com esse código.';
  });
}

function formularioDeCodigo() {
  const formulario = criar('form');
  const entrada = document.createElement('input');
  entrada.placeholder = 'código do grupo';
  entrada.maxLength = 10;
  entrada.autocomplete = 'off';
  entrada.autocapitalize = 'none';
  entrada.setAttribute('aria-label', 'Código do grupo');
  formulario.append(entrada, criar('button', 'Entrar', 'principal'));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (entrada.value.trim()) entrarPeloCodigo(entrada.value.trim().toLowerCase());
  });
  return cartaoDe('Entrar com código', formulario);
}

function telaDoGrupo(grupo, eu, amigos, ranking, nomeDe) {
  const duelo = grupo.tipo === 'especifico';
  const souLider = grupo.lider === eu.id;
  const dentro = grupo.membros.filter((m) => m.aceito);
  const convidados = grupo.membros.filter((m) => !m.aceito);

  const linha = (pessoa, detalhe, botao) => {
    const l = criar('div', '', 'pessoa');
    const rosto = criar('div', '', pessoa.id === grupo.lider ? 'rosto lider' : 'rosto');
    rosto.append(retrato(pessoa.foto));
    const quem = criar('div');
    quem.append(criar('strong', pessoa.nome), criar('span', detalhe, 'suave'));
    const acoes = criar('div', '', 'acoes');
    if (botao) acoes.append(botao);
    l.append(rosto, quem, acoes);
    return l;
  };

  const topo = cartaoDe(grupo.nome, criar('p', situacaoDoDesafio(grupo), 'suave'), avisoNaTela());
  if (grupo.foto) topo.prepend(fotoDoGrupo(grupo.foto));
  if (duelo) topo.append(avisoDoSistema(grupo, eu, nomeDe, desenharAmigos));
  if (souLider && grupo.desafio_dias && !grupo.comecou_em) {
    const faltam = duelo ? dentro.filter((m) => !m.exercicio) : [];
    const comecar = botaoDe(duelo ? 'Começar duelo' : 'Começar desafio', () => {
      const pergunta = duelo
        ? `Começar o duelo de ${grupo.desafio_dias} dias? Depois disso os exercícios ficam travados.`
        : `Começar agora o desafio de ${grupo.desafio_dias} dias?`;
      if (confirm(pergunta)) mudarGrupo((a) => chamar('comecar_desafio', { g: grupo.id }, a));
    }, 'principal');
    comecar.disabled = faltam.length > 0;
    topo.append(comecar);
    if (faltam.length) topo.append(criar('p', `Falta escolher: ${faltam.map((m) => m.nome).join(', ')}.`, 'suave'));
  }

  topo.append(botaoDe('💬 Abrir chat', () => abrirChat(grupo, eu, nomeDe), 'principal'),
    botaoDe('📈 Progresso do grupo', () => abrirProgressoDoGrupo(grupo), 'largo'), botaoDeAvisos());

  // Ranking: maior XP primeiro (empate: mais dias). O servidor já manda nessa ordem.
  const maisDias = Math.max(0, ...ranking.map((r) => r.dias));
  const colocados = ranking.map((r, i) => {
    const p = dentro.find((m) => m.id === r.id);
    if (!p) return null;
    const { nivel, noNivel, doNivel } = nivelDoGrupo(r.xp);
    const l = linha(p, `Nível ${nivel} · ${r.xp.toLocaleString('pt-BR')} XP · ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}`);
    const quem = l.children[1];
    const medalha = r.xp ? ['🥇 ', '🥈 ', '🥉 '][i] ?? `${i + 1}º ` : '';
    quem.firstChild.textContent = medalha + p.nome + (p.id === eu.id ? ' (você)' : '');
    quem.append(barra(noNivel, doNivel, `XP do nível de ${p.nome}`));
    if (maisDias && r.dias === maisDias) quem.append(criar('small', '🔥 Mais constante', 'patente'));
    return l;
  }).filter(Boolean);
  if (grupo.comecou_em && duelo) {
    topo.append(botaoDe('🏆 Ver pódios do duelo', () => abrirPodiosDoDuelo(grupo), 'principal'));
  } else if (grupo.comecou_em) {
    const encerrado = diaDoDesafio(grupo) > grupo.desafio_dias;
    topo.append(botaoDe(encerrado ? '🏆 Ver resultado do desafio' : '🏆 Ver pódio parcial',
      () => abrirPodio(grupo, ranking, encerrado), encerrado ? 'principal' : 'largo'));
  }

  const pessoas = duelo ? cartaoDe(`Participantes (${dentro.length})`,
    ...dentro.map((p) => linha(p, p.exercicio ? `⚔️ ${nomeDe(p.exercicio)}` : 'Ainda não escolheu')),
    ...convidados.map((p) => linha(p, 'Convite enviado', souLider
      ? botaoDe('Cancelar', () => mudarGrupo((a) => chamar('remover_membro', { g: grupo.id, outro: p.id }, a)))
      : null))) : cartaoDe(`Ranking (${dentro.length})`,
    criar('p', grupo.comecou_em ? 'Conta os treinos finalizados no desafio, depois de cada um entrar.' : 'Conta os treinos finalizados depois que cada pessoa entrou.', 'suave'),
    ...colocados,
    ...convidados.map((p) => linha(p, 'Convite enviado', souLider
      ? botaoDe('Cancelar', () => mudarGrupo((a) => chamar('remover_membro', { g: grupo.id, outro: p.id }, a)))
      : null)));

  const convidar = cartaoDe('Convidar');
  const foraDoGrupo = amigos.filter((a) => a.situacao === 'amigo' && !grupo.membros.some((m) => m.id === a.id));
  foraDoGrupo.forEach((a) => convidar.append(linha(a, `@${a.usuario}`,
    botaoDe('Convidar', () => mudarGrupo((e) => chamar('convidar_para_grupo', { g: grupo.id, amigo: a.id }, e))))));
  const aviso = criar('p', '', 'aviso');
  aviso.hidden = true;
  convidar.append(botaoDe('Enviar link do grupo', async () => {
    const link = `${location.origin}${location.pathname}?grupo=${grupo.codigo}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Meu Treino', text: `Entre no grupo ${grupo.nome}:`, url: link });
      else {
        await navigator.clipboard.writeText(link);
        aviso.textContent = 'Link copiado!';
        aviso.hidden = false;
      }
    } catch (e) {
      if (e.name !== 'AbortError') { aviso.textContent = link; aviso.hidden = false; }
    }
  }, 'largo'), criar('p', `Código do grupo: ${grupo.codigo}`, 'suave codigo'), aviso);

  // Sair ou apagar volta para a lista.
  const deixar = (funcao) => mudarGrupo(async (a) => {
    await chamar(funcao, { g: grupo.id }, a);
    history.back();
  });
  const config = criar('details', '', 'cartao');
  config.append(criar('summary', '⚙️ Configurações do grupo'));
  if (souLider) {
    grupo.membros.filter((m) => m.aceito && m.id !== eu.id).forEach((p) => config.append(linha(p, `@${p.usuario}`,
      botaoDe('Remover', () => {
        if (confirm(`Remover ${p.nome} do grupo?`)) mudarGrupo((a) => chamar('remover_membro', { g: grupo.id, outro: p.id }, a));
      }))));
  }
  if (souLider) {
    const botoes = criar('div', '', 'opcoes');
    botoes.append(botaoDe('📷 Tirar foto', () => trocarFotoDoGrupo(grupo, 'environment')),
      botaoDe('🖼️ Galeria', () => trocarFotoDoGrupo(grupo, null)));
    config.append(criar('h3', 'Foto do grupo'), botoes);
  }
  config.append(botaoDe('Sair do grupo', () => {
    const resto = !souLider ? '' : dentro.length > 1 ? ' A liderança passa para o membro mais antigo.' : ' Como você é a única pessoa, o grupo será apagado.';
    if (confirm(`Sair de "${grupo.nome}"?${resto}`)) deixar('sair_do_grupo');
  }, 'largo'));
  if (souLider) {
    config.append(botaoDe('Apagar grupo', () => {
      if (confirm(`Apagar "${grupo.nome}" para todo mundo? Não dá para desfazer.`)) deixar('apagar_grupo');
    }, 'largo perigo'));
  }

  return [botaoDe('‹ Meus grupos', () => history.back(), 'voltar-grupo'), topo, pessoas, convidar, config];
}

addEventListener('popstate', desenharAmigos);

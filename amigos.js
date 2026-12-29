// ---------- Aba Amigos: conta na internet (Supabase). O resto do app não depende disto. ----------
// Estes dois dados são públicos: quem protege as informações são as regras de acesso do servidor.
const SUPA_URL = 'https://uugxsckowxtviellimwb.supabase.co';
const SUPA_CHAVE = 'sb_publishable_r-XO3lWRP7_ekr3eczw4EA_NU0e-wiR';

const conta = {
  ler() {
    try { return JSON.parse(localStorage.getItem('conta')); } catch (e) { return null; }
  },
  guardar(dados) {
    localStorage.setItem('conta', JSON.stringify({
      token: dados.access_token,
      renovar: dados.refresh_token,
      vence: Date.now() + dados.expires_in * 1000,
      id: dados.user.id,
      nome: dados.user.user_metadata?.full_name ?? ''
    }));
  },
  sair() { localStorage.removeItem('conta'); }
};

async function pedir(caminho, { metodo = 'GET', corpo, token, cabecalhos } = {}) {
  const resposta = await fetch(SUPA_URL + caminho, {
    method: metodo,
    headers: {
      apikey: SUPA_CHAVE,
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...cabecalhos
    },
    body: corpo && JSON.stringify(corpo)
  });
  const texto = await resposta.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!resposta.ok) {
    const erro = new Error(dados?.message ?? dados?.msg ?? dados?.error_description ?? 'erro');
    erro.status = resposta.status;
    erro.codigo = dados?.code;
    throw erro;
  }
  return dados;
}

// Devolve um acesso válido, renovando quando estiver para vencer.
let renovando = null;
async function acesso() {
  const atual = conta.ler();
  if (!atual) return null;
  if (Date.now() < atual.vence - 60000) return atual;
  renovando ??= pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: atual.renovar } })
    .then((dados) => { conta.guardar(dados); return conta.ler(); })
    .catch((e) => {
      if (e.status === 400 || e.status === 401) { conta.sair(); return null; }
      throw e; // sem internet: mantém o login
    })
    .finally(() => { renovando = null; });
  return renovando;
}

// ---------- Login com o Google ----------
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function entrarComGoogle() {
  const ajustes = await pedir('/auth/v1/settings');
  if (!ajustes.external?.google) throw new Error('O login com o Google ainda não foi ligado no servidor.');
  const segredo = base64url(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem('segredoLogin', segredo);
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(segredo));
  const volta = location.origin + location.pathname;
  location.assign(`${SUPA_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(volta)}`
    + `&code_challenge=${base64url(new Uint8Array(resumo))}&code_challenge_method=s256`);
}

let avisoDeLogin = '';
// Na volta do Google o endereço traz um código, trocado aqui pelo acesso.
async function concluirLogin() {
  const parametros = new URLSearchParams(location.search);
  const codigo = parametros.get('code');
  const falhou = parametros.get('error_description') ?? parametros.get('error');
  if (!codigo && !falhou) return;
  history.replaceState(null, '', location.pathname + '#amigos');
  mostrarTela();
  const segredo = localStorage.getItem('segredoLogin');
  localStorage.removeItem('segredoLogin');
  if (falhou || !segredo) {
    avisoDeLogin = 'O login não foi concluído. Tente de novo.';
    return;
  }
  try {
    conta.guardar(await pedir('/auth/v1/token?grant_type=pkce',
      { metodo: 'POST', corpo: { auth_code: codigo, code_verifier: segredo } }));
  } catch (e) {
    console.error(e);
    avisoDeLogin = 'O login não foi concluído. Tente de novo.';
  }
}

// ---------- Telas ----------
let pedidoDeAmigos = 0;
async function desenharAmigos() {
  if (location.hash !== '#amigos') return;
  const pedido = ++pedidoDeAmigos;
  const tela = document.getElementById('tela-amigos');
  const mostrar = (...partes) => { if (pedido === pedidoDeAmigos) tela.replaceChildren(...partes); };
  const cartao = (...filhos) => {
    const c = criar('div', '', 'cartao');
    c.append(...filhos);
    return c;
  };
  const semRede = () => mostrar(cartao(criar('h2', 'Sem internet'),
    criar('p', 'A aba Amigos precisa de internet. O resto do app funciona normalmente.'),
    botaoDe('Tentar de novo', desenharAmigos, 'principal')));

  if (!navigator.onLine) return semRede();
  mostrar(criar('p', 'Carregando…', 'suave'));
  try {
    const eu = await acesso();
    if (!eu) {
      const aviso = criar('p', avisoDeLogin, 'aviso');
      aviso.hidden = !avisoDeLogin;
      const entrar = botaoDe('Entrar com o Google', async () => {
        entrar.disabled = true;
        try {
          await entrarComGoogle();
        } catch (e) {
          aviso.textContent = e.message.startsWith('O login') ? e.message : 'Não consegui conectar. Tente de novo.';
          aviso.hidden = false;
          entrar.disabled = false;
        }
      }, 'principal');
      return mostrar(cartao(criar('h2', 'Treine com seus amigos'),
        criar('p', 'Entre para adicionar amigos e participar de grupos.'), entrar, aviso,
        criar('p', 'Peso, IMC, desconfortos e fotos de progresso continuam só no seu celular.', 'suave')));
    }
    const [perfil] = await pedir(`/rest/v1/perfis?id=eq.${eu.id}&select=usuario,nome,foto`, { token: eu.token });
    if (perfil) {
      const lista = await pedir('/rest/v1/rpc/minhas_amizades', { metodo: 'POST', corpo: {}, token: eu.token });
      // Link de grupo abre direto na parte Grupos.
      if (localStorage.getItem('conviteGrupo')) parte = 'grupos';
      const conteudo = parte === 'grupos'
        ? await cartoesDeGrupos(eu, lista)
        : [cartaoDoPerfil(perfil), ...cartoesDeAmigos(perfil, lista)];
      mostrar(seletorDeParte(), ...conteudo);
    }
    else mostrar(formularioDePerfil(null, eu));
  } catch (e) {
    console.error(e);
    if (e instanceof TypeError) return semRede();
    mostrar(cartao(criar('p', 'Não consegui falar com o servidor. Tente mais tarde.', 'aviso'),
      botaoDe('Tentar de novo', desenharAmigos, 'principal'),
      botaoDe('Sair da conta', () => { conta.sair(); desenharAmigos(); }, 'largo')));
  }
}

// A aba tem duas partes: Amigos e Grupos.
let parte = 'amigos';
function seletorDeParte() {
  const c = criar('div', '', 'opcoes seletor');
  [['amigos', 'Amigos'], ['grupos', 'Grupos']].forEach(([chave, texto]) => {
    const b = botaoDe(texto, () => {
      parte = chave;
      history.replaceState(null, '');
      desenharAmigos();
    });
    b.setAttribute('aria-pressed', String(parte === chave));
    c.append(b);
  });
  return c;
}

function retrato(foto) {
  if (!foto) {
    const vazio = criar('div', '🙂', 'sem-foto');
    vazio.setAttribute('aria-hidden', 'true');
    return vazio;
  }
  const img = criar('img', '', 'foto-amigo');
  img.src = foto;
  img.alt = 'Foto do perfil';
  return img;
}

function cartaoDoPerfil(perfil) {
  const c = criar('div', '', 'cartao perfil');
  c.append(retrato(perfil.foto), criar('h2', perfil.nome), criar('p', `@${perfil.usuario}`, 'suave'),
    botaoDe('Editar perfil', async () => {
      const eu = conta.ler();
      document.getElementById('tela-amigos').replaceChildren(formularioDePerfil(perfil, eu));
    }, 'largo'),
    botaoDe('Sair da conta', async () => {
      await desativarAvisos().catch(console.error);
      conta.sair();
      desenharAmigos();
    }, 'largo'));
  return c;
}

function formularioDePerfil(perfil, eu) {
  let foto = perfil?.foto ?? null;
  const c = criar('form', '', 'cartao perfil');
  let imagem = retrato(foto);
  const usarFoto = async (arquivo) => {
    const reduzida = await reduzirFoto(arquivo, 256, true);
    foto = await new Promise((ok, erro) => {
      const leitor = new FileReader();
      leitor.onload = () => ok(leitor.result);
      leitor.onerror = erro;
      leitor.readAsDataURL(reduzida);
    });
    const nova = retrato(foto);
    imagem.replaceWith(nova);
    imagem = nova;
  };
  const escolher = criar('div', '', 'opcoes');
  escolher.append(botaoDe('📷 Tirar foto', () => pedirFoto('user', usarFoto)),
    botaoDe('🖼️ Galeria', () => pedirFoto(null, usarFoto)));

  const campoDeTexto = (rotulo, valor, maximo) => {
    const caixa = criar('label', rotulo);
    const entrada = document.createElement('input');
    entrada.value = valor;
    entrada.maxLength = maximo;
    entrada.autocomplete = 'off';
    caixa.append(entrada);
    return { caixa, entrada };
  };
  const nome = campoDeTexto('Nome', perfil?.nome ?? eu.nome.slice(0, 40), 40);
  const usuario = campoDeTexto('Nome de usuário', perfil?.usuario ?? '', 20);
  usuario.entrada.autocapitalize = 'none';
  usuario.entrada.addEventListener('input', () => {
    usuario.entrada.value = usuario.entrada.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
  });

  const aviso = criar('p', '', 'aviso');
  aviso.hidden = true;
  const avisar = (texto) => { aviso.textContent = texto; aviso.hidden = false; };
  const salvar = criar('button', 'Salvar', 'principal');
  c.append(criar('h2', perfil ? 'Editar perfil' : 'Crie seu perfil'), imagem, escolher, nome.caixa, usuario.caixa,
    criar('p', 'De 3 a 20 letras sem acento, números ou _. É assim que seus amigos vão te achar.', 'suave'),
    salvar, aviso);
  if (perfil) c.append(botaoDe('Cancelar', desenharAmigos, 'largo'));

  c.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const dados = { nome: nome.entrada.value.trim(), usuario: usuario.entrada.value, foto };
    if (!dados.nome) return avisar('Escreva seu nome.');
    if (dados.usuario.length < 3) return avisar('O nome de usuário precisa de pelo menos 3 caracteres.');
    salvar.disabled = true;
    try {
      const atual = await acesso();
      if (!atual) return desenharAmigos();
      await pedir(perfil ? `/rest/v1/perfis?id=eq.${atual.id}` : '/rest/v1/perfis', {
        metodo: perfil ? 'PATCH' : 'POST',
        corpo: perfil ? dados : { id: atual.id, ...dados },
        token: atual.token
      });
      desenharAmigos();
    } catch (e) {
      console.error(e);
      avisar(e.codigo === '23505' ? 'Esse nome de usuário já existe. Escolha outro.' : 'Não consegui salvar. Confira a internet.');
      salvar.disabled = false;
    }
  });
  return c;
}

// ---------- Amigos ----------
// Link de convite: ...?amigo=nome. Fica guardado até a pessoa entrar e confirmar.
function guardarConvite() {
  const parametros = new URLSearchParams(location.search);
  const nome = parametros.get('amigo');
  const grupo = parametros.get('grupo');
  if (!nome && !grupo) return;
  if (/^[a-z0-9_]{3,20}$/.test(nome ?? '')) localStorage.setItem('convite', nome);
  if (/^[a-z0-9]{10}$/.test(grupo ?? '')) localStorage.setItem('conviteGrupo', grupo);
  history.replaceState(null, '', location.pathname + '#amigos');
  mostrarTela();
}

const RESPOSTAS = {
  enviado: 'Pedido enviado!',
  aceita: 'Pronto, vocês agora são amigos!',
  repetido: 'Vocês já são amigos ou o pedido já foi enviado.',
  voce: 'Esse é o seu próprio nome de usuário.',
  nao_existe: 'Não achei ninguém com esse nome de usuário.',
  sem_perfil: 'Crie seu perfil antes.'
};
let avisoDeAmigos = '';

// Faz uma mudança no servidor e redesenha a tela.
async function mudarAmizade(acao) {
  try {
    const eu = await acesso();
    if (eu) await acao(eu);
  } catch (e) {
    console.error(e);
    avisoDeAmigos = 'Não consegui agora. Confira a internet e tente de novo.';
  }
  await desenharAmigos();
}
const chamar = (funcao, corpo, eu) => pedir(`/rest/v1/rpc/${funcao}`, { metodo: 'POST', corpo, token: eu.token });
const pedirAmizade = (nome) => mudarAmizade(async (eu) => {
  avisoDeAmigos = RESPOSTAS[await chamar('pedir_amizade', { nome_usuario: nome }, eu)] ?? '';
});
const desfazer = (outro) => mudarAmizade(async (eu) => {
  avisoDeAmigos = '';
  await pedir(`/rest/v1/amizades?or=(and(de.eq.${eu.id},para.eq.${outro}),and(de.eq.${outro},para.eq.${eu.id}))`,
    { metodo: 'DELETE', token: eu.token });
});

function cartoesDeAmigos(perfil, lista) {
  const cartoes = [];
  const caixa = (titulo, ...filhos) => {
    const c = criar('div', '', 'cartao');
    c.append(criar('h2', titulo), ...filhos);
    cartoes.push(c);
    return c;
  };
  const linha = (pessoa, ...botoes) => {
    const l = criar('div', '', 'pessoa');
    const quem = criar('div');
    quem.append(criar('strong', pessoa.nome ?? `@${pessoa.usuario}`),
      criar('span', pessoa.nome ? `@${pessoa.usuario}` : 'Esperando resposta', 'suave'));
    const acoes = criar('div', '', 'acoes');
    acoes.append(...botoes);
    l.append(retrato(pessoa.foto), quem, acoes);
    return l;
  };
  const da = (situacao) => lista.filter((p) => p.situacao === situacao);

  const convite = localStorage.getItem('convite');
  if (convite && convite !== perfil.usuario) {
    const esquecer = () => localStorage.removeItem('convite');
    caixa('Convite', criar('p', `Adicionar @${convite} como amigo?`),
      botaoDe('Adicionar', () => { esquecer(); pedirAmizade(convite); }, 'principal'),
      botaoDe('Agora não', () => { esquecer(); desenharAmigos(); }, 'largo'));
  }

  const recebidos = da('recebido');
  if (recebidos.length) {
    caixa(`Pedidos (${recebidos.length})`, ...recebidos.map((p) => linha(p,
      botaoDe('Aceitar', () => mudarAmizade((eu) => { avisoDeAmigos = ''; return chamar('aceitar_amizade', { outro: p.id }, eu); }), 'principal'),
      botaoDe('Recusar', () => desfazer(p.id)))));
  }

  const entrada = document.createElement('input');
  entrada.placeholder = 'nome de usuário';
  entrada.maxLength = 21;
  entrada.autocomplete = 'off';
  entrada.autocapitalize = 'none';
  entrada.setAttribute('aria-label', 'Nome de usuário do amigo');
  const aviso = criar('p', avisoDeAmigos, 'aviso');
  aviso.hidden = !avisoDeAmigos;
  aviso.setAttribute('role', 'status');
  avisoDeAmigos = '';
  const formulario = criar('form');
  formulario.append(entrada, criar('button', 'Adicionar', 'principal'));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const nome = entrada.value.trim().toLowerCase().replace(/^@/, '');
    if (nome) pedirAmizade(nome);
  });
  const compartilhar = botaoDe('Enviar meu link de amigo', async () => {
    const link = `${location.origin}${location.pathname}?amigo=${perfil.usuario}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Meu Treino', text: 'Me adiciona no Meu Treino:', url: link });
      else {
        await navigator.clipboard.writeText(link);
        aviso.textContent = 'Link copiado!';
        aviso.hidden = false;
      }
    } catch (e) {
      if (e.name !== 'AbortError') { aviso.textContent = link; aviso.hidden = false; }
    }
  }, 'largo');
  caixa('Adicionar amigo', formulario, compartilhar, aviso);

  const amigos = da('amigo');
  caixa(`Meus amigos (${amigos.length})`, ...(amigos.length
    ? amigos.map((p) => linha(p, botaoDe('Remover', () => {
      if (confirm(`Remover ${p.nome} dos seus amigos?`)) desfazer(p.id);
    })))
    : [criar('p', 'Você ainda não adicionou ninguém.', 'suave')]));

  const enviados = da('enviado');
  if (enviados.length) caixa('Pedidos enviados', ...enviados.map((p) => linha(p, botaoDe('Cancelar', () => desfazer(p.id)))));
  return cartoes;
}

addEventListener('hashchange', desenharAmigos);
// quem volta ao app vê pedidos novos
document.addEventListener('visibilitychange', () => { if (!document.hidden && !document.activeElement?.matches('input, select')) desenharAmigos(); });
addEventListener('online', desenharAmigos);
// eu.js e treino.js (que têm funções usadas aqui) já foram carregados.
guardarConvite();
concluirLogin().then(() => { desenharAmigos(); enviarTreinos(); renovarAvisos(); });

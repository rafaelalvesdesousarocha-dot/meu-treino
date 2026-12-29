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
    if (perfil) mostrar(cartaoDoPerfil(perfil), cartao(criar('h2', 'Amigos e grupos'),
      criar('p', 'Sua conta está pronta. Adicionar amigos chega na próxima etapa.', 'suave')));
    else mostrar(formularioDePerfil(null, eu));
  } catch (e) {
    console.error(e);
    if (e instanceof TypeError) return semRede();
    mostrar(cartao(criar('p', 'Não consegui falar com o servidor. Tente mais tarde.', 'aviso'),
      botaoDe('Tentar de novo', desenharAmigos, 'principal'),
      botaoDe('Sair da conta', () => { conta.sair(); desenharAmigos(); }, 'largo')));
  }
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
    botaoDe('Sair da conta', () => { conta.sair(); desenharAmigos(); }, 'largo'));
  return c;
}

function formularioDePerfil(perfil, eu) {
  let foto = perfil?.foto ?? null;
  const c = criar('form', '', 'cartao perfil');
  let imagem = retrato(foto);
  const escolher = botaoDe('Escolher foto', () => pedirFoto(null, async (arquivo) => {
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
  }), 'largo');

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

addEventListener('hashchange', desenharAmigos);
addEventListener('online', desenharAmigos);
// eu.js e treino.js (que têm funções usadas aqui) já foram carregados.
concluirLogin().then(desenharAmigos);

// ---------- Chat do grupo. Usa as funções de amigos.js e grupos.js. ----------
const fotosDoChat = new Map(); // cada foto é baixada uma vez só

function abrirChat(grupo, eu, nomeDe) {
  const souLider = grupo.lider === eu.id;
  const janela = criar('dialog', '', 'chat');
  janela.setAttribute('aria-label', `Chat de ${grupo.nome}`);
  let relogio = null;
  let desenhado = null;

  const topo = criar('div', '', 'chat-topo');
  topo.append(botaoDe('‹ Voltar', () => janela.close()), criar('strong', grupo.nome));
  const lista = criar('div', '', 'chat-lista');
  lista.append(criar('p', 'Carregando…', 'suave'));
  const aviso = criar('p', '', 'aviso');
  aviso.hidden = true;
  aviso.setAttribute('role', 'status');
  const avisar = (texto) => { aviso.textContent = texto; aviso.hidden = !texto; };

  // Foto escolhida aparece antes de enviar.
  let foto = null;
  const previa = criar('div', '', 'chat-previa');
  previa.hidden = true;
  const imagemPrevia = criar('img');
  imagemPrevia.alt = 'Foto escolhida';
  const tirarFoto = () => { foto = null; previa.hidden = true; imagemPrevia.removeAttribute('src'); };
  previa.append(imagemPrevia, botaoDe('Tirar foto', tirarFoto));

  const formulario = criar('form', '', 'chat-envio');
  const usarFoto = async (arquivo) => {
    foto = await fotoParaEnviar(arquivo);
    imagemPrevia.src = foto;
    previa.hidden = false;
  };
  const camera = botaoDe('📷', () => pedirFoto('environment', usarFoto));
  camera.setAttribute('aria-label', 'Tirar foto');
  const galeria = botaoDe('🖼️', () => pedirFoto(null, usarFoto));
  galeria.setAttribute('aria-label', 'Escolher foto da galeria');
  const entrada = document.createElement('input');
  entrada.placeholder = 'Mensagem';
  entrada.maxLength = 1000;
  entrada.autocomplete = 'off';
  entrada.setAttribute('aria-label', 'Mensagem');
  const enviar = criar('button', 'Enviar', 'principal sem-margem');
  formulario.append(camera, galeria, entrada, enviar);

  // Devolve falso quando não deu certo.
  async function chamarNoChat(funcao, corpo) {
    try {
      const atual = await acesso();
      if (!atual) { janela.close(); return false; }
      return { dados: await chamar(funcao, corpo, atual) };
    } catch (e) {
      console.error(e);
      avisar(e.message === 'nao_e_membro' ? 'Você não está mais neste grupo.' : 'Sem conexão. Tente de novo.');
      return false;
    }
  }

  async function atualizar() {
    clearTimeout(relogio);
    if (!janela.open) return;
    if (!document.hidden) {
      const resposta = await chamarNoChat('ver_mensagens', { g: grupo.id });
      if (resposta && janela.open) desenhar(resposta.dados);
    }
    clearTimeout(relogio);
    if (janela.open) relogio = setTimeout(atualizar, 5000);
  }

  function desenhar(mensagens) {
    const marca = mensagens.map((m) => m.id).join();
    if (marca === desenhado) return;
    const noFim = desenhado === null || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80;
    desenhado = marca;
    avisar('');
    const rolarAoFim = () => { if (noFim) lista.scrollTop = lista.scrollHeight; };
    let diaAnterior = '';
    lista.replaceChildren(...mensagens.flatMap((m) => {
      const quando = new Date(m.criado_em);
      const dia = quando.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
      const minha = m.autor === eu.id;
      const balao = criar('div', '', minha ? 'balao meu' : 'balao');
      if (!minha) balao.append(criar('strong', m.nome));
      if (m.tem_foto) {
        const img = criar('img');
        img.alt = `Foto enviada por ${m.nome}`;
        img.addEventListener('load', rolarAoFim);
        balao.append(img);
        mostrarFotoDoChat(m.id, img);
      }
      if (m.texto) balao.append(criar('span', m.texto));
      const rodape = criar('small', quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      if (minha || souLider) {
        rodape.append(botaoDe('Apagar', async () => {
          if (confirm('Apagar esta mensagem para todo mundo?') && await chamarNoChat('apagar_mensagem', { mensagem: m.id })) atualizar();
        }, 'apagar'));
      }
      balao.append(rodape);
      const novoDia = dia !== diaAnterior;
      diaAnterior = dia;
      return novoDia ? [criar('p', dia, 'chat-dia'), balao] : [balao];
    }));
    if (!mensagens.length) lista.append(criar('p', 'Nenhuma mensagem ainda. Comece a conversa!', 'suave'));
    rolarAoFim();
  }

  async function mostrarFotoDoChat(id, img) {
    if (!fotosDoChat.has(id)) {
      const resposta = await chamarNoChat('ver_foto', { mensagem: id });
      if (!resposta || !resposta.dados) return;
      fotosDoChat.set(id, resposta.dados);
    }
    img.src = fotosDoChat.get(id);
  }

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const texto = entrada.value.trim();
    if (!texto && !foto) return;
    enviar.disabled = true;
    avisar('');
    if (await chamarNoChat('enviar_mensagem', { g: grupo.id, texto_msg: texto, foto_msg: foto })) {
      entrada.value = '';
      tirarFoto();
      acesso().then((a) => a && chamarAvisar(a, { grupo: grupo.id })).catch(console.error);
      await atualizar();
      lista.scrollTop = lista.scrollHeight;
    }
    enviar.disabled = false;
  });

  const sistema = criar('div');
  const desenharSistema = () => sistema.replaceChildren(avisoDoSistema(grupo, eu, nomeDe, async () => {
    const resposta = await chamarNoChat('ver_grupo', { g: grupo.id });
    if (resposta?.dados) grupo = resposta.dados;
    desenharSistema();
    desenharAmigos();
  }));
  if (grupo.tipo === 'especifico') desenharSistema();

  janela.append(topo, sistema, lista, aviso, previa, formulario);
  janela.addEventListener('close', () => { clearTimeout(relogio); janela.remove(); });
  document.body.append(janela);
  janela.showModal();
  atualizar();
}

// Reduz a foto para caber no servidor.
async function fotoParaEnviar(arquivo) {
  for (const lado of [960, 720, 480]) {
    const reduzida = await reduzirFoto(arquivo, lado, false);
    const texto = await new Promise((ok, erro) => {
      const leitor = new FileReader();
      leitor.onload = () => ok(leitor.result);
      leitor.onerror = erro;
      leitor.readAsDataURL(reduzida);
    });
    if (texto.length <= 300000) return texto;
  }
  throw new Error('foto grande demais');
}

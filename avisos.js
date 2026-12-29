// ---------- Avisos de mensagem nova (chegam mesmo com o app fechado) ----------
// Usa as funções de amigos.js. Quem mostra o aviso é o sw.js.
const temAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function inscricaoAtual() {
  if (!temAvisos()) return null;
  const registro = await navigator.serviceWorker.getRegistration();
  return registro?.pushManager.getSubscription() ?? null;
}

function chamarAvisar(eu, corpo) {
  return pedir('/functions/v1/avisar', { metodo: corpo ? 'POST' : 'GET', corpo, token: eu.token });
}

async function guardarInscricao(inscricao, eu) {
  const { endpoint, keys } = inscricao.toJSON();
  await chamar('salvar_aviso', { endereco: endpoint, chave: keys.p256dh, segredo: keys.auth }, eu);
}

async function ativarAvisos() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('negado');
  const eu = await acesso();
  const { publica } = await chamarAvisar(eu);
  const chave = Uint8Array.from(atob(publica.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const registro = await navigator.serviceWorker.ready;
  const inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await guardarInscricao(inscricao, eu);
}

// Também usado ao sair da conta, para o aparelho não receber avisos de outra pessoa.
async function desativarAvisos() {
  const inscricao = await inscricaoAtual();
  if (!inscricao) return;
  try {
    const eu = await acesso();
    if (eu) await chamar('apagar_aviso', { endereco: inscricao.endpoint }, eu);
  } finally {
    await inscricao.unsubscribe();
  }
}

// O endereço do aparelho pode mudar: confirma no servidor quando o app abre.
async function renovarAvisos() {
  try {
    const inscricao = await inscricaoAtual();
    const eu = inscricao && await acesso();
    if (eu) await guardarInscricao(inscricao, eu);
  } catch (e) {
    console.error(e);
  }
}

function botaoDeAvisos() {
  const caixa = criar('div');
  if (!temAvisos()) return caixa;
  const aviso = criar('p', '', 'aviso');
  aviso.hidden = true;
  let ligado = false;
  const botao = botaoDe('🔔 Ativar avisos', async () => {
    botao.disabled = true;
    aviso.hidden = true;
    try {
      if (ligado) await desativarAvisos();
      else await ativarAvisos();
      await mostrar();
    } catch (e) {
      console.error(e);
      aviso.textContent = e.message === 'negado'
        ? 'O celular bloqueou os avisos. Libere as notificações deste app nas configurações do celular.'
        : 'Não consegui agora. Confira a internet e tente de novo.';
      aviso.hidden = false;
    }
    botao.disabled = false;
  }, 'largo');
  async function mostrar() {
    ligado = Notification.permission === 'granted' && Boolean(await inscricaoAtual());
    botao.textContent = ligado ? '🔕 Desativar avisos' : '🔔 Ativar avisos';
  }
  mostrar();
  caixa.append(botao, aviso);
  return caixa;
}

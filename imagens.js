// ---------- Imagens para compartilhar: pódio do desafio e progresso de cada um ----------
// Desenhadas no próprio celular, sempre no tema escuro. Funciona com as funções dos outros arquivos.
const LARGURA = 1080;
const COR = { fundo: '#0b0c10', cartao: '#16181f', texto: '#f3f4f8', suave: '#9aa1b2', destaque: '#ff7a3d' };

function novaTela(altura) {
  const tela = document.createElement('canvas');
  tela.width = LARGURA;
  tela.height = altura;
  const c = tela.getContext('2d');
  c.fillStyle = COR.fundo;
  c.fillRect(0, 0, LARGURA, altura);
  return { tela, c };
}

// Texto que encolhe com reticências para não passar da largura.
function escrever(c, texto, x, y, { tamanho = 36, peso = 400, cor = COR.texto, alinhar = 'left', maximo = LARGURA - 120 } = {}) {
  c.font = `${peso} ${tamanho}px system-ui, sans-serif`;
  c.fillStyle = cor;
  c.textAlign = alinhar;
  let t = String(texto);
  if (c.measureText(t).width > maximo) {
    while (t.length > 1 && c.measureText(`${t}…`).width > maximo) t = t.slice(0, -1);
    t += '…';
  }
  c.fillText(t, x, y);
}

function caixa(c, x, y, l, a, cor = COR.cartao, raio = 32) {
  c.fillStyle = cor;
  c.beginPath();
  c.roundRect(x, y, l, a, raio);
  c.fill();
}

function degrade(c, x, y, l, a) {
  const g = c.createLinearGradient(x, y, x + l, y + a);
  g.addColorStop(0, '#e8480f');
  g.addColorStop(1, '#d81b60');
  return g;
}

async function carregarImagem(origem) {
  if (!origem) return null;
  const img = new Image();
  img.src = origem;
  try { await img.decode(); } catch (e) { return null; }
  return img;
}

// Foto redonda; sem foto, a primeira letra do nome.
function rosto(c, img, nome, x, y, raio) {
  c.save();
  c.beginPath();
  c.arc(x, y, raio, 0, Math.PI * 2);
  c.fillStyle = COR.cartao;
  c.fill();
  c.clip();
  if (img) {
    const lado = Math.min(img.width, img.height);
    c.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, x - raio, y - raio, raio * 2, raio * 2);
  } else {
    escrever(c, nome.charAt(0).toUpperCase(), x, y + raio * .35, { tamanho: raio, peso: 800, cor: COR.destaque, alinhar: 'center' });
  }
  c.restore();
  c.strokeStyle = degrade(c, x - raio, y - raio, raio * 2, raio * 2);
  c.lineWidth = 8;
  c.beginPath();
  c.arc(x, y, raio + 4, 0, Math.PI * 2);
  c.stroke();
}

// pessoas: já em ordem de colocação, com { nome, foto, xp, dias, quilos, reps, recorde, evolucao }.
async function desenharPodio(titulo, subtitulo, pessoas) {
  const altura = 1080 + pessoas.length * 210 + (pessoas.length > 3 ? 90 : 0);
  const { tela, c } = novaTela(altura);
  escrever(c, titulo, 540, 90, { tamanho: 64, peso: 800, alinhar: 'center' });
  escrever(c, subtitulo, 540, 145, { tamanho: 34, cor: COR.destaque, peso: 700, alinhar: 'center' });

  const fotos = await Promise.all(pessoas.map((p) => carregarImagem(p.foto)));
  // 2º à esquerda, 1º no meio, 3º à direita.
  const lugares = [{ i: 1, x: 210, topo: 720, raio: 95 }, { i: 0, x: 540, topo: 640, raio: 125 }, { i: 2, x: 870, topo: 780, raio: 95 }];
  for (const { i, x, topo, raio } of lugares) {
    const p = pessoas[i];
    if (!p) continue;
    const centro = topo - raio - 125;
    rosto(c, fotos[i], p.nome, x, centro, raio);
    if (i === 0) escrever(c, '👑', x, centro - raio - 15, { tamanho: 90, alinhar: 'center' });
    escrever(c, p.nome, x, topo - 70, { tamanho: 38, peso: 700, alinhar: 'center', maximo: 300 });
    escrever(c, `${p.xp.toLocaleString('pt-BR')} XP`, x, topo - 25, { tamanho: 32, cor: COR.suave, alinhar: 'center' });
    caixa(c, x - 150, topo, 300, 960 - topo, i === 0 ? degrade(c, x - 150, topo, 300, 960 - topo) : COR.cartao, 20);
    escrever(c, `${i + 1}º`, x, topo + 110, { tamanho: 90, peso: 800, alinhar: 'center' });
  }

  let y = 1020;
  if (pessoas.length > 3) {
    escrever(c, `🐢 Último lugar: ${pessoas.at(-1).nome}`, 540, y + 20, { tamanho: 38, peso: 700, alinhar: 'center' });
    y += 90;
  }
  const maisDias = Math.max(...pessoas.map((p) => p.dias));
  pessoas.forEach((p, i) => {
    caixa(c, 40, y, 1000, 190);
    const constante = maisDias && p.dias === maisDias ? '  🔥 Mais constante' : '';
    escrever(c, `${i + 1}º ${p.nome}${constante}`, 75, y + 55, { tamanho: 38, peso: 800, maximo: 930 });
    escrever(c, `${p.xp.toLocaleString('pt-BR')} XP · ${p.dias} ${p.dias === 1 ? 'dia' : 'dias'} · ${p.quilos.toLocaleString('pt-BR')} kg levantados · ${p.reps.toLocaleString('pt-BR')} repetições`,
      75, y + 105, { tamanho: 30, cor: COR.suave, maximo: 930 });
    const destaques = [p.recorde && `Recorde: ${p.recorde}`, p.evolucao && `Evoluiu: ${p.evolucao}`].filter(Boolean).join(' · ');
    escrever(c, destaques || 'Sem recordes neste período', 75, y + 155, { tamanho: 30, cor: COR.destaque, maximo: 930 });
    y += 210;
  });
  escrever(c, 'Meu Treino', 540, altura - 30, { tamanho: 28, cor: COR.suave, alinhar: 'center' });
  return tela;
}

async function desenharMeuProgresso(p, nome, foto, nomeDe) {
  const exercicios = [...p.historico].map(([id, pontos]) => {
    const recorde = pontos.reduce((a, b) => (b.carga > a.carga ? b : a));
    return { id, recorde, subiu: Math.round((recorde.carga - pontos[0].carga) / pontos[0].carga * 100) };
  });
  const recordes = [...exercicios].sort((a, b) => b.recorde.carga - a.recorde.carga).slice(0, 5)
    .map((e) => [nomeDe(e.id), `${textoNumero(e.recorde.carga)} kg × ${e.recorde.reps}`]);
  const evolucoes = exercicios.filter((e) => e.subiu > 0).sort((a, b) => b.subiu - a.subiu).slice(0, 3)
    .map((e) => [nomeDe(e.id), `+${e.subiu}%`]);
  const conquistas = p.conquistas.filter((c) => c.feita).slice(-4).map((c) => [`🏆 ${c.nome}`, '']);
  const blocos = [['Melhores recordes', recordes], ['Melhores evoluções', evolucoes], ['Conquistas', conquistas]]
    .filter(([, linhas]) => linhas.length);

  const altura = 690 + blocos.reduce((t, [, linhas]) => t + 130 + linhas.length * 60, 0);
  const { tela, c } = novaTela(altura);
  rosto(c, foto, nome, 540, 170, 110);
  escrever(c, nome, 540, 370, { tamanho: 60, peso: 800, alinhar: 'center' });
  escrever(c, `${p.patente} · Nível ${p.nivel}`, 540, 425, { tamanho: 36, peso: 700, cor: COR.destaque, alinhar: 'center' });
  [[p.diasTreinados, 'dias de treino'], [p.xp, 'XP total'], [p.conquistas.filter((x) => x.feita).length, 'conquistas']]
    .forEach(([valor, rotulo], i) => {
      const x = 40 + i * 340;
      caixa(c, x, 460, 320, 150);
      escrever(c, valor.toLocaleString('pt-BR'), x + 160, 535, { tamanho: 60, peso: 800, alinhar: 'center' });
      escrever(c, rotulo, x + 160, 585, { tamanho: 28, cor: COR.suave, alinhar: 'center' });
    });
  let y = 640;
  for (const [titulo, linhas] of blocos) {
    caixa(c, 40, y, 1000, 100 + linhas.length * 60);
    escrever(c, titulo, 80, y + 65, { tamanho: 38, peso: 800, cor: COR.destaque });
    linhas.forEach(([texto, valor], i) => {
      const linha = y + 130 + i * 60;
      escrever(c, texto, 80, linha, { tamanho: 34, maximo: valor ? 620 : 920 });
      if (valor) escrever(c, valor, 1000, linha, { tamanho: 34, peso: 700, alinhar: 'right', maximo: 280 });
    });
    y += 130 + linhas.length * 60;
  }
  escrever(c, 'Meu Treino', 540, altura - 20, { tamanho: 28, cor: COR.suave, alinhar: 'center' });
  return tela;
}

// Mostra a imagem pronta, com os botões de compartilhar e salvar.
async function mostrarImagem(tela, arquivo) {
  const blob = await new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('imagem'))), 'image/png'));
  const endereco = URL.createObjectURL(blob);
  const janela = criar('dialog', '', 'chat imagem-pronta');
  janela.setAttribute('aria-label', 'Imagem para compartilhar');
  const topo = criar('div', '', 'chat-topo');
  topo.append(botaoDe('‹ Voltar', () => janela.close()), criar('strong', 'Sua imagem'));
  const area = criar('div', '', 'progresso-conteudo');
  const img = criar('img');
  img.src = endereco;
  img.alt = 'Prévia da imagem';
  area.append(img);

  const salvar = () => {
    const link = document.createElement('a');
    link.href = endereco;
    link.download = arquivo;
    link.click();
  };
  const botoes = criar('div', '', 'opcoes imagem-botoes');
  const compartilhar = botaoDe('📤 Compartilhar', async () => {
    const dados = { files: [new File([blob], arquivo, { type: 'image/png' })] };
    if (!navigator.canShare?.(dados)) return salvar();
    try {
      await navigator.share(dados);
    } catch (e) {
      if (e.name !== 'AbortError') salvar();
    }
  }, 'principal sem-margem');
  botoes.append(compartilhar, botaoDe('Salvar', salvar));
  janela.append(topo, area, botoes);
  janela.addEventListener('close', () => { URL.revokeObjectURL(endereco); janela.remove(); });
  document.body.append(janela);
  janela.showModal();
}

// Pódio do grupo: com o desafio encerrado é o resultado; antes disso, a parcial.
async function abrirPodio(grupo, ranking, encerrado) {
  try {
    const eu = await acesso();
    const [linhas, exercicios] = await Promise.all([chamar('marcas_do_grupo', { g: grupo.id }, eu), carregarBiblioteca()]);
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    const nomeDe = (id) => nomes.get(id) ?? id;
    const fim = new Date(`${grupo.comecou_em}T12:00`);
    fim.setDate(fim.getDate() + grupo.desafio_dias - 1);
    const ultimoDia = fim.toLocaleDateString('sv');
    const marcas = organizarMarcas(linhas.filter(([, , dia]) => dia >= grupo.comecou_em && dia <= ultimoDia));

    const pessoas = ranking.map((r) => {
      const membro = grupo.membros.find((m) => m.id === r.id);
      if (!membro) return null;
      const dela = [...(marcas.get(r.id) ?? [])].map(([id, lista]) => ({ id, melhor: melhorMarca(lista), subiu: evolucao(lista) }));
      const recorde = [...dela].sort((a, b) => b.melhor.carga - a.melhor.carga || b.melhor.reps - a.melhor.reps)[0];
      const subiu = dela.filter((d) => d.subiu > 0).sort((a, b) => b.subiu - a.subiu)[0];
      return {
        nome: membro.nome, foto: membro.foto, xp: r.xp, dias: r.dias, quilos: r.quilos, reps: r.reps,
        recorde: recorde && `${nomeDe(recorde.id)} ${textoMarca(recorde.melhor, recorde.id)}`,
        evolucao: subiu && `${nomeDe(subiu.id)} +${subiu.subiu}%`
      };
    }).filter(Boolean);

    const subtitulo = `${encerrado ? 'Resultado' : 'Parcial'} · desafio de ${grupo.desafio_dias} dias`;
    await mostrarImagem(await desenharPodio(grupo.nome, subtitulo, pessoas), 'podio.png');
  } catch (e) {
    console.error(e);
    alert('Não consegui montar o pódio. Confira a internet e tente de novo.');
  }
}

async function compartilharMeuProgresso() {
  try {
    const exercicios = await carregarBiblioteca();
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    const p = calcularProgresso(await lerRegistros(), perfilAtual, hoje());
    const guardada = await lerItem('foto:perfil');
    const endereco = guardada ? URL.createObjectURL(guardada.imagem) : null;
    const foto = await carregarImagem(endereco);
    const tela = await desenharMeuProgresso(p, perfilAtual.nome ?? 'Eu', foto, (id) => nomes.get(id) ?? id);
    if (endereco) URL.revokeObjectURL(endereco);
    await mostrarImagem(tela, 'meu-progresso.png');
  } catch (e) {
    console.error(e);
    alert('Não consegui montar a imagem.');
  }
}

// ---------- Foto do treino (para mostrar ao personal) ----------
// Não usa IA nem internet: desenha os treinos guardados no celular.
function desenharFotoDoTreino(plano, perfil, objetivo, nomeDe) {
  const altura = 240 + plano.treinos.reduce((t, d) => t + 150 + d.itens.length * 100, 0) + 60;
  const { tela, c } = novaTela(altura);
  escrever(c, `Treino de ${perfil.nome}`, 540, 100, { tamanho: 60, peso: 800, alinhar: 'center' });
  escrever(c, `${objetivo} · ${perfil.dias} ${perfil.dias === 1 ? 'dia' : 'dias'} por semana · divisão ${plano.treinos.map((t) => t.letra).join('')}`,
    540, 165, { tamanho: 32, cor: COR.suave, alinhar: 'center', maximo: 1000 });

  let y = 220;
  for (const treino of plano.treinos) {
    const alto = 120 + treino.itens.length * 100;
    caixa(c, 40, y, 1000, alto);
    caixa(c, 70, y + 28, 72, 72, degrade(c, 70, y + 28, 72, 72), 18);
    escrever(c, treino.letra, 106, y + 79, { tamanho: 44, peso: 800, alinhar: 'center' });
    const titulo = treino.titulo.charAt(0).toUpperCase() + treino.titulo.slice(1);
    escrever(c, titulo, 170, y + 77, { tamanho: 38, peso: 800, maximo: 840 });
    treino.itens.forEach((item, i) => {
      const linha = y + 155 + i * 100;
      const detalhe = item.minutos ? `${item.minutos} minutos`
        : `${item.series} séries de ${item.reps} · descanso ${item.descanso} s`;
      escrever(c, `${i + 1}. ${nomeDe(item.id)}`, 75, linha, { tamanho: 36, peso: 700, maximo: 930 });
      escrever(c, detalhe, 120, linha + 40, { tamanho: 28, cor: COR.suave, maximo: 885 });
    });
    y += alto + 30;
  }
  escrever(c, 'Meu Treino', 540, altura - 25, { tamanho: 28, cor: COR.suave, alinhar: 'center' });
  return tela;
}

async function exportarTreino() {
  try {
    const [plano, exercicios] = await Promise.all([lerPlano(), carregarBiblioteca()]);
    if (!plano || !perfilAtual) return alert('Responda o questionário primeiro para montar seu treino.');
    const nomes = new Map(exercicios.map((e) => [e.id, e.nome]));
    const objetivo = document.querySelector(`[name="objetivo"] option[value="${perfilAtual.objetivo}"]`).textContent;
    await mostrarImagem(desenharFotoDoTreino(plano, perfilAtual, objetivo, (id) => nomes.get(id) ?? id), 'meu-treino.png');
  } catch (e) {
    console.error(e);
    alert('Não consegui montar a imagem.');
  }
}
document.getElementById('botao-exportar-treino').addEventListener('click', exportarTreino);

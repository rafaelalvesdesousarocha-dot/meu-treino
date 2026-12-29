// ---------- XP dos grupos ----------
// O mesmo treino vale para a Progressão (no aparelho) e para os grupos.
// Por série: repetições × (1 + 5% por kg). Cardio: 1 XP por minuto.
// Só entram os dias com "Finalizar treino". Vai para o servidor apenas o resumo do dia.

function resumoDosDias(registros, diasFinalizados, idade) {
  const menor = idade < 18; // como na Progressão, menores não ganham XP por aumentar carga
  const dias = new Map();
  for (const { id, dia, dados } of registros) {
    if (!diasFinalizados.has(dia)) continue;
    const d = dias.get(dia) ?? { dia, xp: 0, series: 0, reps: 0, quilos: 0, minutos: 0 };
    for (const s of (dados.series ?? []).slice(0, 10)) {
      let reps = paraNumero(s.reps);
      if (EM_SEGUNDOS.includes(id)) reps /= 3; // anotada em segundos
      reps = Math.min(reps, 100);
      if (!reps) continue;
      const carga = Math.min(paraNumero(s.carga), 500);
      d.series += 1;
      d.reps += reps;
      d.quilos += carga * reps;
      d.xp += reps * (1 + (menor ? 0 : 0.05 * carga));
    }
    const minutos = Math.min(paraNumero(dados.minutos), 300);
    d.minutos += minutos;
    d.xp += minutos;
    dias.set(dia, d);
  }
  const inteiro = (n, maximo) => Math.min(Math.round(n), maximo);
  return [...dias.values()].filter((d) => d.series || d.minutos).map((d) => ({
    dia: d.dia,
    xp: inteiro(d.xp, 100000),
    series: inteiro(d.series, 200),
    reps: inteiro(d.reps, 20000),
    quilos: inteiro(d.quilos, 1000000),
    minutos: inteiro(d.minutos, 600)
  }));
}

// Manda os treinos dos últimos 90 dias. Sem internet, fica para a próxima vez.
async function enviarTreinos() {
  try {
    const perfil = await lerPerfil();
    if (!navigator.onLine || !perfil) return;
    const eu = await acesso();
    if (!eu) return;
    const limite = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const horas = new Map(); // dia -> hora do último treino finalizado nele
    const finalizados = new Set();
    for (const [chave, sessao] of await lerTudo()) {
      const [tipo, dia] = String(chave).split(':');
      if (tipo !== 'sessao' || dia < limite) continue;
      finalizados.add(dia);
      if (sessao.quando && !(horas.get(dia) > sessao.quando)) horas.set(dia, sessao.quando);
    }
    const emDuelo = exerciciosEmDuelo();
    if (!finalizados.size && !emDuelo.length) return;
    const registros = await lerRegistros();
    const dias = resumoDosDias(registros, finalizados, perfil.idade)
      .map((d) => ({ ...d, quando: horas.get(d.dia) ?? null }));
    if (dias.length) await chamar('enviar_dias', { dias }, eu);
    const marcas = marcasDosDias(registros, finalizados, perfil.idade, emDuelo).slice(-3000);
    if (marcas.length) await chamar('enviar_marcas', { marcas }, eu);
  } catch (e) {
    console.error(e); // quem ainda não criou o perfil também cai aqui
  }
}

// Nível no grupo: começa no 0 e cada um pede um pouco mais de XP.
function nivelDoGrupo(xp) {
  let nivel = 0;
  let resto = xp;
  while (resto >= 200 + 50 * nivel) resto -= 200 + 50 * nivel++;
  return { nivel, noNivel: resto, doNivel: 200 + 50 * nivel };
}

addEventListener('online', enviarTreinos);

// IMC = peso (kg) dividido pela altura (m) ao quadrado.
// Adultos: faixas fixas. Menores de 18: tabela da OMS por idade e sexo.
function calcularImc(perfil) {
  const metros = perfil.altura / 100;
  const valor = perfil.peso / (metros * metros);
  const menor = perfil.idade < 18;
  let classe;
  if (menor) {
    // A idade vem em anos completos: usamos o meio do ano (ex.: 15 anos e 6 meses).
    const mes = perfil.idade * 12 + 6;
    const [menos3, menos2, mais1, mais2] = OMS_IMC[perfil.sexo][mes - OMS_MES_INICIAL];
    if (valor < menos3) classe = 'Magreza acentuada';
    else if (valor < menos2) classe = 'Magreza';
    else if (valor <= mais1) classe = 'Peso adequado';
    else if (valor <= mais2) classe = 'Sobrepeso';
    else classe = 'Obesidade';
  } else {
    if (valor < 18.5) classe = 'Abaixo do peso';
    else if (valor < 25) classe = 'Peso adequado';
    else if (valor < 30) classe = 'Sobrepeso';
    else classe = 'Obesidade';
  }
  return { valor, classe, menor };
}

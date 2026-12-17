export interface BarraSvg {
  x: number;
  width: number;
}

export interface DadosCodigoBarrasFebraban {
  bancoCodigo: string;
  bancoDigito: string;
  vencimento: string;
  valor: number;
  agencia: string;
  carteira: string;
  nossoNumero: string;
  conta: string;
}

export interface ResultadoFebraban {
  codigoBarras: string;
  linhaDigitavel: string;
  fatorVencimento: string;
}

const PADRAO_I2OF5: Record<string, string> = {
  '0': 'NNWWN',
  '1': 'WNNNW',
  '2': 'NWNNW',
  '3': 'WWNNN',
  '4': 'NNWNW',
  '5': 'WNWNN',
  '6': 'NWWNN',
  '7': 'NNNWW',
  '8': 'WNNWN',
  '9': 'NWNWN'
};

/**
 * Calcula o fator de vencimento conforme regra FEBRABAN vigente após 22/02/2025
 * (reinício do fator em 1000 em 2025-02-22).
 */
export function calcularFatorVencimento(vencimentoIso: string): string {
  const baseMs = Date.UTC(2025, 1, 22); // 22/02/2025 -> fator 1000
  const [ano, mes, dia] = vencimentoIso.split('-').map(Number);
  if (!ano || !mes || !dia) {
    return '0000';
  }
  const alvoMs = Date.UTC(ano, mes - 1, dia);
  const diffDias = Math.floor((alvoMs - baseMs) / 86_400_000);
  if (diffDias < 0) {
    // Datas anteriores a 22/02/2025 usam a base clássica 07/10/1997
    const baseAntigaMs = Date.UTC(1997, 9, 7);
    const fatorAntigo = Math.max(1, Math.floor((alvoMs - baseAntigaMs) / 86_400_000));
    return String(fatorAntigo).padStart(4, '0').slice(-4);
  }
  const fator = 1000 + (diffDias % 9000);
  return String(fator).padStart(4, '0');
}

export function calcularModulo10(bloco: string): string {
  let soma = 0;
  let peso = 2;

  for (let i = bloco.length - 1; i >= 0; i--) {
    let produto = Number(bloco[i]) * peso;
    if (produto > 9) {
      produto = Math.floor(produto / 10) + (produto % 10);
    }
    soma += produto;
    peso = peso === 2 ? 1 : 2;
  }

  const resto = soma % 10;
  return String((10 - resto) % 10);
}

export function calcularModulo11CodigoBarras(bloco43: string): string {
  let soma = 0;
  let peso = 2;

  for (let i = bloco43.length - 1; i >= 0; i--) {
    soma += Number(bloco43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }

  const resto = soma % 11;
  const dv = 11 - resto;
  if (dv === 0 || dv === 1 || dv >= 10) {
    return '1';
  }
  return String(dv);
}

export function gerarCodigoELinhaFebraban(dados: DadosCodigoBarrasFebraban): ResultadoFebraban {
  const banco = apenasDigitos(dados.bancoCodigo, 3);
  const moeda = '9';
  const fatorVencimento = calcularFatorVencimento(dados.vencimento);
  const valorCentavos = String(Math.round(Math.max(0, dados.valor) * 100)).padStart(10, '0').slice(-10);

  // Campo livre: 25 dígitos (agência 4 + carteira 3 + nosso número 11 + conta 7)
  const agencia = apenasDigitos(dados.agencia, 4);
  const carteira = apenasDigitos(dados.carteira, 3);
  const nossoNumero = apenasDigitos(dados.nossoNumero, 11);
  const conta = apenasDigitos(dados.conta, 7);
  const campoLivre = `${agencia}${carteira}${nossoNumero}${conta}`;

  const bloco43 = `${banco}${moeda}${fatorVencimento}${valorCentavos}${campoLivre}`;
  const dvGeral = calcularModulo11CodigoBarras(bloco43);
  const codigoBarras = `${banco}${moeda}${dvGeral}${fatorVencimento}${valorCentavos}${campoLivre}`;

  // Linha digitável (47 dígitos formatados em 5 campos)
  const c1Base = `${banco}${moeda}${campoLivre.slice(0, 5)}`;
  const c1 = `${c1Base}${calcularModulo10(c1Base)}`;

  const c2Base = campoLivre.slice(5, 15);
  const c2 = `${c2Base}${calcularModulo10(c2Base)}`;

  const c3Base = campoLivre.slice(15, 25);
  const c3 = `${c3Base}${calcularModulo10(c3Base)}`;

  const c4 = dvGeral;
  const c5 = `${fatorVencimento}${valorCentavos}`;

  const linhaDigitavel =
    `${c1.slice(0, 5)}.${c1.slice(5)} ` +
    `${c2.slice(0, 5)}.${c2.slice(5)} ` +
    `${c3.slice(0, 5)}.${c3.slice(5)} ` +
    `${c4} ${c5}`;

  return { codigoBarras, linhaDigitavel, fatorVencimento };
}

/**
 * Converte um código numérico de tamanho par (44 dígitos FEBRABAN) em barras SVG
 * no padrão Intercalado 2 de 5 (ITF / I2of5).
 */
export function gerarBarrasIntercalado2De5(codigo: string): { barras: BarraSvg[]; larguraTotal: number } {
  const digitos = codigo.replace(/\D/g, '');
  const normalizado = digitos.length % 2 === 0 ? digitos : `0${digitos}`;

  const estreita = 1;
  const larga = 3;
  const barras: BarraSvg[] = [];
  let cursor = 0;

  const adicionarElemento = (ehBarra: boolean, tipo: 'N' | 'W') => {
    const largura = tipo === 'W' ? larga : estreita;
    if (ehBarra) {
      barras.push({ x: cursor, width: largura });
    }
    cursor += largura;
  };

  // Início I2of5: NNNN (barra estreita, espaço estreito, barra estreita, espaço estreito)
  adicionarElemento(true, 'N');
  adicionarElemento(false, 'N');
  adicionarElemento(true, 'N');
  adicionarElemento(false, 'N');

  // Pares de dígitos intercalados (barras = 1º dígito, espaços = 2º dígito)
  for (let i = 0; i < normalizado.length; i += 2) {
    const p1 = PADRAO_I2OF5[normalizado[i]] ?? PADRAO_I2OF5['0'];
    const p2 = PADRAO_I2OF5[normalizado[i + 1]] ?? PADRAO_I2OF5['0'];
    for (let j = 0; j < 5; j++) {
      adicionarElemento(true, p1[j] as 'N' | 'W');
      adicionarElemento(false, p2[j] as 'N' | 'W');
    }
  }

  // Fim I2of5: WNN (barra larga, espaço estreito, barra estreita)
  adicionarElemento(true, 'W');
  adicionarElemento(false, 'N');
  adicionarElemento(true, 'N');

  return { barras, larguraTotal: cursor };
}

function apenasDigitos(valor: string, tamanho: number): string {
  return valor.replace(/\D/g, '').padStart(tamanho, '0').slice(-tamanho);
}

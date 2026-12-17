export type ProvedorBoleto = 'mercado-pago' | 'pagarme';

export type OrigemBoleto = 'parcela' | 'avulso';

export type StatusBoleto = 'Emitido' | 'Vencido' | 'Pago' | 'Cancelado';

export interface Boleto {
  id: string;
  origem: OrigemBoleto;
  parcelaId?: string;
  analiseId?: number;
  provedorDestino: ProvedorBoleto;
  bancoCodigo: string;
  bancoDigito: string;
  bancoNome: string;
  beneficiarioNome: string;
  beneficiarioCnpj: string;
  agencia: string;
  conta: string;
  carteira: string;
  nossoNumero: string;
  numeroDocumento: string;
  localPagamento: string;
  codigoBarras: string;
  linhaDigitavel: string;
  pagadorNome: string;
  pagadorCpf: string;
  pagadorEmail?: string;
  pagadorEndereco?: string;
  descricao: string;
  vencimento: string;
  valorOriginal: number;
  desconto: number;
  multaPercentual: number;
  jurosDiaPercentual: number;
  valorCobrado: number;
  instrucoes: string;
  geradoEm: string;
  pagoEm?: string;
  canceladoEm?: string;
  status: StatusBoleto;
}

export type BoletoSimulado = Boleto;

export interface CriarBoletoAvulsoInput {
  provedorDestino: ProvedorBoleto;
  pagadorNome: string;
  pagadorCpf: string;
  pagadorEmail?: string;
  pagadorEndereco?: string;
  descricao: string;
  vencimento: string;
  valorOriginal: number;
  desconto?: number;
  multaPercentual?: number;
  jurosDiaPercentual?: number;
  instrucoes?: string;
}

export interface CriarBoletoParcelaOpcoes {
  provedorDestino?: ProvedorBoleto;
  desconto?: number;
  multaPercentual?: number;
  jurosDiaPercentual?: number;
  instrucoes?: string;
  vencimento?: string;
}

export interface PayloadIntegracaoBoleto {
  provedor: ProvedorBoleto;
  nomeProvedor: string;
  endpointSugerido: string;
  observacaoSeguranca: string;
  payload: Record<string, unknown>;
}

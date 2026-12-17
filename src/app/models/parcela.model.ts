export type StatusParcela = 'Paga' | 'Pendente' | 'Em atraso';

export interface Parcela {
  id: string;
  analiseId: number;
  cliente: string;
  cpf: string;
  vencimento: string;
  valor: number;
  pagamento?: string;
  status: StatusParcela;
}

export interface CobrancaDemonstrativa {
  id: string;
  parcelaId: string;
  analiseId: number;
  cliente: string;
  cpf: string;
  vencimento: string;
  valor: number;
  geradaEm: string;
  status: 'Demonstrativa';
  pagavel: false;
}

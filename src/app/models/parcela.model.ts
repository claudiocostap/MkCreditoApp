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

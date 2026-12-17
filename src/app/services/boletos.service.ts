import { Injectable } from '@angular/core';
import { forkJoin, Observable, of, throwError } from 'rxjs';
import { delay, map, switchMap } from 'rxjs/operators';
import {
  Boleto,
  CriarBoletoAvulsoInput,
  CriarBoletoParcelaOpcoes,
  PayloadIntegracaoBoleto,
  ProvedorBoleto,
  StatusBoleto
} from '../models/boleto.model';
import { Pessoa } from '../models/pessoa.model';
import { gerarCodigoELinhaFebraban } from '../utils/febraban-boleto.util';
import { ParcelasService } from './parcelas.service';
import { PessoaService } from './pessoas.service';

interface ConfiguracaoProvedor {
  bancoCodigo: string;
  bancoDigito: string;
  bancoNome: string;
  agencia: string;
  conta: string;
  carteira: string;
}

const CONFIG_PROVEDOR: Record<ProvedorBoleto, ConfiguracaoProvedor> = {
  'mercado-pago': {
    bancoCodigo: '323',
    bancoDigito: '5',
    bancoNome: 'Mercado Pago',
    agencia: '0001',
    conta: '4589210',
    carteira: '109'
  },
  pagarme: {
    bancoCodigo: '197',
    bancoDigito: '0',
    bancoNome: 'Pagar.me / Stone',
    agencia: '0001',
    conta: '7823415',
    carteira: '009'
  }
};

const BENEFICIARIO_NOME = 'MkCrédito Serviços Financeiros Ltda';
const BENEFICIARIO_CNPJ = '12.345.678/0001-90';
const LOCAL_PAGAMENTO = 'Pagável em qualquer banco ou casa lotérica até o vencimento';

@Injectable({
  providedIn: 'root'
})
export class BoletosService {
  private nextBoletoId = 1;
  private boletosMock: Boleto[] = [];

  constructor(
    private parcelasService: ParcelasService,
    private pessoaService: PessoaService
  ) {
    this.boletosMock = [
      this.montarBoleto({
        origem: 'parcela',
        parcelaId: 'P-1003',
        analiseId: 1,
        provedorDestino: 'mercado-pago',
        pagadorNome: 'Ana Clara Souza',
        pagadorCpf: '123.456.789-01',
        pagadorEmail: 'ana.souza@email.com',
        pagadorEndereco: 'Av. Paulista, 1000 - Bela Vista, São Paulo/SP - CEP 01310-100',
        descricao: 'Parcela P-1003 — Proposta #1',
        vencimento: '2027-01-15',
        valorOriginal: 1625.5,
        desconto: 0,
        multaPercentual: 2,
        jurosDiaPercentual: 0.033,
        instrucoes: 'Após o vencimento, cobrar multa de 2,00% e juros de 0,033% ao dia. Não receber após 30 dias do vencimento.',
        geradoEm: '2026-12-10T10:30:00.000Z'
      }),
      this.montarBoleto({
        origem: 'avulso',
        provedorDestino: 'pagarme',
        pagadorNome: 'Carlos Eduardo Lima',
        pagadorCpf: '987.654.321-09',
        pagadorEmail: 'carlos.lima@email.com',
        pagadorEndereco: 'Rua das Flores, 250 - Centro, Rio de Janeiro/RJ - CEP 20040-002',
        descricao: 'Taxa de avaliação cadastral',
        vencimento: '2026-12-28',
        valorOriginal: 350,
        desconto: 25,
        multaPercentual: 2,
        jurosDiaPercentual: 0.033,
        instrucoes: 'Desconto de R$ 25,00 concedido para pagamento até o vencimento.',
        geradoEm: '2026-12-15T14:15:00.000Z'
      })
    ];
  }

  getBoletos(): Observable<Boleto[]> {
    const lista = this.boletosMock.map(boleto => ({
      ...boleto,
      status: this.calcularStatus(boleto)
    }));
    return of(lista).pipe(delay(150));
  }

  getBoletoAtivoDaParcela(parcelaId: string): Boleto | undefined {
    const encontrado = this.boletosMock.find(
      boleto => boleto.parcelaId === parcelaId && boleto.status !== 'Cancelado'
    );
    return encontrado ? { ...encontrado, status: this.calcularStatus(encontrado) } : undefined;
  }

  gerarPorParcela(parcelaId: string, opcoes: CriarBoletoParcelaOpcoes = {}): Observable<Boleto> {
    return forkJoin({
      parcelas: this.parcelasService.getParcelas(),
      pessoas: this.pessoaService.getPessoas()
    }).pipe(
      switchMap(({ parcelas, pessoas }) => {
        const parcela = parcelas.find(item => item.id === parcelaId);
        if (!parcela) {
          return throwError(() => new Error(`Parcela ${parcelaId} não encontrada.`));
        }
        if (parcela.status === 'Paga') {
          return throwError(() => new Error(`A parcela ${parcelaId} já está paga.`));
        }

        const existente = this.boletosMock.find(
          item => item.parcelaId === parcelaId && item.status !== 'Cancelado'
        );
        if (existente) {
          return of({ ...existente, status: this.calcularStatus(existente) }).pipe(delay(120));
        }

        const desconto = this.normalizarNumero(opcoes.desconto, 0);
        if (desconto < 0 || desconto >= parcela.valor) {
          return throwError(() => new Error('O desconto deve ser maior ou igual a zero e menor que o valor da parcela.'));
        }

        const multa = this.normalizarNumero(opcoes.multaPercentual, 2);
        const jurosDia = this.normalizarNumero(opcoes.jurosDiaPercentual, 0.033);
        const pessoa = pessoas.content.find(item => item.cpf === parcela.cpf);
        const vencimento = opcoes.vencimento?.trim() || parcela.vencimento;

        const novo = this.montarBoleto({
          origem: 'parcela',
          parcelaId: parcela.id,
          analiseId: parcela.analiseId,
          provedorDestino: opcoes.provedorDestino ?? 'mercado-pago',
          pagadorNome: pessoa?.nome ?? parcela.cliente,
          pagadorCpf: parcela.cpf,
          pagadorEmail: pessoa?.email,
          pagadorEndereco: pessoa ? this.formatarEndereco(pessoa) : undefined,
          descricao: `Parcela ${parcela.id} — Proposta #${parcela.analiseId}`,
          vencimento,
          valorOriginal: parcela.valor,
          desconto,
          multaPercentual: multa,
          jurosDiaPercentual: jurosDia,
          instrucoes: opcoes.instrucoes?.trim() ||
            `Após o vencimento, cobrar multa de ${this.formatarPercentual(multa, 2)}% e juros de ${this.formatarPercentual(jurosDia, 3)}% ao dia.`,
          geradoEm: new Date().toISOString()
        });

        this.boletosMock.unshift(novo);
        return of({ ...novo }).pipe(delay(150));
      })
    );
  }

  criarAvulso(input: CriarBoletoAvulsoInput): Observable<Boleto> {
    const pagadorNome = input.pagadorNome?.trim();
    const pagadorCpf = input.pagadorCpf?.trim();
    const descricao = input.descricao?.trim();
    const vencimento = input.vencimento?.trim();
    const valorOriginal = this.normalizarNumero(input.valorOriginal, 0);
    const desconto = this.normalizarNumero(input.desconto, 0);
    const multa = this.normalizarNumero(input.multaPercentual, 2);
    const jurosDia = this.normalizarNumero(input.jurosDiaPercentual, 0.033);

    if (!pagadorNome || !pagadorCpf || !descricao || !vencimento) {
      return throwError(() => new Error('Preencha nome do pagador, CPF, descrição e vencimento.'));
    }
    if (valorOriginal <= 0) {
      return throwError(() => new Error('O valor do boleto deve ser maior que zero.'));
    }
    if (desconto < 0 || desconto >= valorOriginal) {
      return throwError(() => new Error('O desconto deve ser maior ou igual a zero e menor que o valor original.'));
    }

    const novo = this.montarBoleto({
      origem: 'avulso',
      provedorDestino: input.provedorDestino,
      pagadorNome,
      pagadorCpf,
      pagadorEmail: input.pagadorEmail?.trim() || undefined,
      pagadorEndereco: input.pagadorEndereco?.trim() || undefined,
      descricao,
      vencimento,
      valorOriginal,
      desconto,
      multaPercentual: multa,
      jurosDiaPercentual: jurosDia,
      instrucoes: input.instrucoes?.trim() ||
        `Após o vencimento, cobrar multa de ${this.formatarPercentual(multa, 2)}% e juros de ${this.formatarPercentual(jurosDia, 3)}% ao dia.`,
      geradoEm: new Date().toISOString()
    });

    this.boletosMock.unshift(novo);
    return of({ ...novo }).pipe(delay(150));
  }

  simularPagamento(boletoId: string): Observable<Boleto> {
    const boleto = this.boletosMock.find(item => item.id === boletoId);
    if (!boleto) {
      return throwError(() => new Error(`Boleto ${boletoId} não encontrado.`));
    }
    if (boleto.status === 'Cancelado') {
      return throwError(() => new Error('Não é possível dar baixa em um boleto cancelado.'));
    }
    if (boleto.pagoEm) {
      return throwError(() => new Error('Este boleto já está pago.'));
    }

    boleto.pagoEm = new Date().toISOString().slice(0, 10);
    boleto.status = 'Pago';

    if (boleto.parcelaId) {
      return this.parcelasService.registrarPagamento(boleto.parcelaId).pipe(
        map(() => ({ ...boleto }))
      );
    }

    return of({ ...boleto }).pipe(delay(150));
  }

  sincronizarPagamentoDaParcela(parcelaId: string): void {
    const boleto = this.boletosMock.find(
      item => item.parcelaId === parcelaId && item.status !== 'Cancelado' && !item.pagoEm
    );
    if (boleto) {
      boleto.pagoEm = new Date().toISOString().slice(0, 10);
      boleto.status = 'Pago';
    }
  }

  cancelarBoleto(boletoId: string): Observable<Boleto> {
    const boleto = this.boletosMock.find(item => item.id === boletoId);
    if (!boleto) {
      return throwError(() => new Error(`Boleto ${boletoId} não encontrado.`));
    }
    if (boleto.pagoEm) {
      return throwError(() => new Error('Não é possível cancelar um boleto já pago.'));
    }
    if (boleto.status === 'Cancelado') {
      return throwError(() => new Error('Este boleto já está cancelado.'));
    }

    boleto.canceladoEm = new Date().toISOString();
    boleto.status = 'Cancelado';
    return of({ ...boleto }).pipe(delay(150));
  }

  montarPayloadProvedor(boleto: Boleto): PayloadIntegracaoBoleto {
    const cpfLimpo = boleto.pagadorCpf.replace(/\D/g, '');
    const emailFallback = boleto.pagadorEmail || 'pagador@exemplo.com.br';

    if (boleto.provedorDestino === 'pagarme') {
      const valorEmCentavos = Math.round(boleto.valorCobrado * 100);
      return {
        provedor: 'pagarme',
        nomeProvedor: 'Pagar.me (API v5)',
        endpointSugerido: 'POST https://api.pagar.me/core/v5/orders',
        observacaoSeguranca:
          'Envie este payload pelo backend (src/server.ts) usando a Secret Key da Pagar.me em variável de ambiente.',
        payload: {
          code: boleto.id,
          items: [
            {
              amount: valorEmCentavos,
              description: boleto.descricao,
              quantity: 1,
              code: boleto.parcelaId || boleto.id
            }
          ],
          customer: {
            name: boleto.pagadorNome,
            email: emailFallback,
            type: 'individual',
            document: cpfLimpo
          },
          payments: [
            {
              payment_method: 'boleto',
              boleto: {
                instructions: boleto.instrucoes,
                due_at: `${boleto.vencimento}T23:59:59Z`,
                document_number: boleto.numeroDocumento,
                type: 'DM'
              }
            }
          ]
        }
      };
    }

    const partesNome = boleto.pagadorNome.trim().split(/\s+/);
    const firstName = partesNome[0] || boleto.pagadorNome;
    const lastName = partesNome.slice(1).join(' ') || 'Cliente';

    return {
      provedor: 'mercado-pago',
      nomeProvedor: 'Mercado Pago (Payments API)',
      endpointSugerido: 'POST https://api.mercadopago.com/v1/payments',
      observacaoSeguranca:
        'Envie este payload pelo backend (src/server.ts) com header Authorization: Bearer <ACCESS_TOKEN> e X-Idempotency-Key.',
      payload: {
        transaction_amount: boleto.valorCobrado,
        description: boleto.descricao,
        payment_method_id: 'bolbradesco',
        external_reference: boleto.id,
        date_of_expiration: `${boleto.vencimento}T23:59:59.000-03:00`,
        payer: {
          email: emailFallback,
          first_name: firstName,
          last_name: lastName,
          identification: {
            type: 'CPF',
            number: cpfLimpo
          }
        }
      }
    };
  }

  private montarBoleto(params: {
    origem: 'parcela' | 'avulso';
    parcelaId?: string;
    analiseId?: number;
    provedorDestino: ProvedorBoleto;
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
    instrucoes: string;
    geradoEm: string;
  }): Boleto {
    const sequencia = this.nextBoletoId++;
    const id = `BOL-${String(sequencia).padStart(6, '0')}`;
    const config = CONFIG_PROVEDOR[params.provedorDestino];
    const valorCobrado = Number(Math.max(0.01, params.valorOriginal - params.desconto).toFixed(2));
    const nossoNumero = String(20260000000 + sequencia).padStart(11, '0');
    const numeroDocumento = params.parcelaId || `DOC-${String(sequencia).padStart(5, '0')}`;

    const febraban = gerarCodigoELinhaFebraban({
      bancoCodigo: config.bancoCodigo,
      bancoDigito: config.bancoDigito,
      vencimento: params.vencimento,
      valor: valorCobrado,
      agencia: config.agencia,
      carteira: config.carteira,
      nossoNumero,
      conta: config.conta
    });

    const boleto: Boleto = {
      id,
      origem: params.origem,
      parcelaId: params.parcelaId,
      analiseId: params.analiseId,
      provedorDestino: params.provedorDestino,
      bancoCodigo: config.bancoCodigo,
      bancoDigito: config.bancoDigito,
      bancoNome: config.bancoNome,
      beneficiarioNome: BENEFICIARIO_NOME,
      beneficiarioCnpj: BENEFICIARIO_CNPJ,
      agencia: config.agencia,
      conta: config.conta,
      carteira: config.carteira,
      nossoNumero,
      numeroDocumento,
      localPagamento: LOCAL_PAGAMENTO,
      codigoBarras: febraban.codigoBarras,
      linhaDigitavel: febraban.linhaDigitavel,
      pagadorNome: params.pagadorNome,
      pagadorCpf: params.pagadorCpf,
      pagadorEmail: params.pagadorEmail,
      pagadorEndereco: params.pagadorEndereco,
      descricao: params.descricao,
      vencimento: params.vencimento,
      valorOriginal: params.valorOriginal,
      desconto: params.desconto,
      multaPercentual: params.multaPercentual,
      jurosDiaPercentual: params.jurosDiaPercentual,
      valorCobrado,
      instrucoes: params.instrucoes,
      geradoEm: params.geradoEm,
      status: 'Emitido'
    };

    boleto.status = this.calcularStatus(boleto);
    return boleto;
  }

  private calcularStatus(boleto: Boleto): StatusBoleto {
    if (boleto.canceladoEm || boleto.status === 'Cancelado') {
      return 'Cancelado';
    }
    if (boleto.pagoEm) {
      return 'Pago';
    }
    const hoje = new Date().toISOString().slice(0, 10);
    return boleto.vencimento < hoje ? 'Vencido' : 'Emitido';
  }

  private normalizarNumero(valor: number | undefined, fallback: number): number {
    if (valor === undefined || valor === null || Number.isNaN(Number(valor))) {
      return fallback;
    }
    return Number(valor);
  }

  private formatarPercentual(valor: number, casas: number): string {
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: casas,
      maximumFractionDigits: casas
    }).format(valor);
  }

  private formatarEndereco(pessoa: Pessoa): string {
    const { logradouro, numero, complemento, bairro, cidade, estado, cep } = pessoa.endereco;
    const compl = complemento ? ` (${complemento})` : '';
    return `${logradouro}, ${numero}${compl} - ${bairro}, ${cidade}/${estado} - CEP ${cep}`;
  }
}

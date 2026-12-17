import { firstValueFrom } from 'rxjs';
import {
  calcularFatorVencimento,
  gerarBarrasIntercalado2De5
} from '../utils/febraban-boleto.util';
import { BoletosService } from './boletos.service';
import { ParcelasService } from './parcelas.service';
import { PessoaService } from './pessoas.service';

describe('BoletosService', () => {
  let parcelasService: ParcelasService;
  let pessoaService: PessoaService;
  let service: BoletosService;

  beforeEach(() => {
    parcelasService = new ParcelasService();
    pessoaService = new PessoaService();
    service = new BoletosService(parcelasService, pessoaService);
  });

  it('cria um boleto avulso com código de barras FEBRABAN (44 dígitos) e linha digitável (47 dígitos)', async () => {
    const boleto = await firstValueFrom(service.criarAvulso({
      provedorDestino: 'mercado-pago',
      pagadorNome: 'João da Silva',
      pagadorCpf: '111.222.333-44',
      pagadorEmail: 'joao@email.com',
      descricao: 'Entrada de contrato',
      vencimento: '2027-02-10',
      valorOriginal: 500,
      desconto: 40
    }));

    const digitosLinha = boleto.linhaDigitavel.replace(/\D/g, '');
    const barcodeSvg = gerarBarrasIntercalado2De5(boleto.codigoBarras);

    expect(boleto.id).toMatch(/^BOL-/);
    expect(boleto.origem).toBe('avulso');
    expect(boleto.bancoCodigo).toBe('323');
    expect(boleto.valorCobrado).toBe(460);
    expect(boleto.status).toBe('Emitido');
    expect(boleto.codigoBarras).toMatch(/^\d{44}$/);
    expect(digitosLinha).toMatch(/^\d{47}$/);
    expect(boleto.linhaDigitavel).toMatch(/^\d{5}\.\d{5} \d{5}\.\d{6} \d{5}\.\d{6} \d \d{14}$/);
    expect(barcodeSvg.barras.length).toBeGreaterThan(100);
    expect(barcodeSvg.larguraTotal).toBe(405);
  });

  it('calcula o fator de vencimento corretamente conforme reinício FEBRABAN de 22/02/2025', () => {
    expect(calcularFatorVencimento('2025-02-22')).toBe('1000');
    expect(calcularFatorVencimento('2025-02-23')).toBe('1001');
  });

  it('rejeita boleto avulso com desconto maior ou igual ao valor original', async () => {
    let erro: unknown;

    try {
      await firstValueFrom(service.criarAvulso({
        provedorDestino: 'pagarme',
        pagadorNome: 'João da Silva',
        pagadorCpf: '111.222.333-44',
        descricao: 'Cobrança inválida',
        vencimento: '2027-02-10',
        valorOriginal: 100,
        desconto: 100
      }));
    } catch (error) {
      erro = error;
    }

    expect(erro).toEqual(jasmine.any(Error));
  });

  it('gera boleto para parcela em aberto, evita duplicatas e enriquece dados do cliente', async () => {
    const primeiro = await firstValueFrom(service.gerarPorParcela('P-1001', {
      provedorDestino: 'pagarme',
      desconto: 25.5
    }));
    const repetido = await firstValueFrom(service.gerarPorParcela('P-1001'));

    expect(primeiro.parcelaId).toBe('P-1001');
    expect(primeiro.origem).toBe('parcela');
    expect(primeiro.bancoCodigo).toBe('197');
    expect(primeiro.pagadorEmail).toBe('ana.souza@email.com');
    expect(primeiro.valorCobrado).toBe(1600);
    expect(primeiro.codigoBarras).toMatch(/^\d{44}$/);
    expect(repetido.id).toBe(primeiro.id);
  });

  it('permite cancelar um boleto de parcela e reemitir um novo', async () => {
    const primeiro = await firstValueFrom(service.gerarPorParcela('P-1002'));
    const cancelado = await firstValueFrom(service.cancelarBoleto(primeiro.id));
    const reemitido = await firstValueFrom(service.gerarPorParcela('P-1002', {
      provedorDestino: 'mercado-pago',
      vencimento: '2027-03-01'
    }));

    expect(cancelado.status).toBe('Cancelado');
    expect(reemitido.id).not.toBe(primeiro.id);
    expect(reemitido.vencimento).toBe('2027-03-01');
  });

  it('registra pagamento de um boleto de parcela e marca a parcela como paga', async () => {
    const boleto = await firstValueFrom(service.gerarPorParcela('P-4001'));
    const pago = await firstValueFrom(service.simularPagamento(boleto.id));
    const parcelas = await firstValueFrom(parcelasService.getParcelas());
    const parcelaAtualizada = parcelas.find(item => item.id === 'P-4001');

    expect(pago.status).toBe('Pago');
    expect(pago.pagoEm).toBeTruthy();
    expect(parcelaAtualizada?.status).toBe('Paga');
  });

  it('não gera boleto para parcela já paga', async () => {
    let erro: unknown;

    try {
      await firstValueFrom(service.gerarPorParcela('P-1000'));
    } catch (error) {
      erro = error;
    }

    expect(erro).toEqual(jasmine.any(Error));
  });

  it('monta payloads de integração para Mercado Pago e Pagar.me', async () => {
    const mpBoleto = await firstValueFrom(service.criarAvulso({
      provedorDestino: 'mercado-pago',
      pagadorNome: 'Maria Oliveira',
      pagadorCpf: '222.333.444-55',
      pagadorEmail: 'maria@email.com',
      descricao: 'Teste MP',
      vencimento: '2027-01-20',
      valorOriginal: 250.5
    }));
    const pagarmeBoleto = await firstValueFrom(service.criarAvulso({
      provedorDestino: 'pagarme',
      pagadorNome: 'Pedro Santos',
      pagadorCpf: '333.444.555-66',
      descricao: 'Teste Pagar.me',
      vencimento: '2027-01-25',
      valorOriginal: 120.75
    }));

    const mpPayload = service.montarPayloadProvedor(mpBoleto);
    const pagarmePayload = service.montarPayloadProvedor(pagarmeBoleto);

    expect(mpPayload.provedor).toBe('mercado-pago');
    expect(mpPayload.payload['payment_method_id']).toBe('bolbradesco');
    expect(mpPayload.payload['transaction_amount']).toBe(250.5);

    expect(pagarmePayload.provedor).toBe('pagarme');
    const items = pagarmePayload.payload['items'] as Array<{ amount: number }>;
    expect(items[0].amount).toBe(12075);
  });
});

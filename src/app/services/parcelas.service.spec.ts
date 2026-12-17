import { firstValueFrom } from 'rxjs';
import { Parcela } from '../models/parcela.model';
import { ParcelasService } from './parcelas.service';

describe('ParcelasService', () => {
  let service: ParcelasService;

  beforeEach(() => {
    service = new ParcelasService();
  });

  it('registra um pagamento e atualiza o status da parcela', async () => {
    await firstValueFrom(service.registrarPagamento('P-1001'));
    const parcelas: Parcela[] = await firstValueFrom(service.getParcelas());

    const parcelaPaga = parcelas.find(parcela => parcela.id === 'P-1001');
    expect(parcelaPaga?.status).toBe('Paga');
    expect(parcelaPaga?.pagamento).toBeTruthy();
  });

  it('retorna erro para uma parcela inexistente', async () => {
    let erroRecebido: unknown;

    try {
      await firstValueFrom(service.registrarPagamento('P-inexistente'));
    } catch (error) {
      erroRecebido = error;
    }

    expect(erroRecebido).toEqual(jasmine.any(Error));
  });

  it('gera uma cobrança demonstrativa não pagável e evita duplicatas', async () => {
    const primeira = await firstValueFrom(service.gerarCobranca('P-1001'));
    const repetida = await firstValueFrom(service.gerarCobranca('P-1001'));
    const cobrancas = await firstValueFrom(service.getCobrancas());

    expect(primeira.id).toMatch(/^SIM-/);
    expect(primeira.pagavel).toBeFalse();
    expect(primeira.status).toBe('Demonstrativa');
    expect(repetida.id).toBe(primeira.id);
    expect(cobrancas.length).toBe(1);
  });

  it('não gera cobrança para parcela paga', async () => {
    let erroRecebido: unknown;

    try {
      await firstValueFrom(service.gerarCobranca('P-1000'));
    } catch (error) {
      erroRecebido = error;
    }

    expect(erroRecebido).toEqual(jasmine.any(Error));
  });
});

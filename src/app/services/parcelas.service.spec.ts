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
});

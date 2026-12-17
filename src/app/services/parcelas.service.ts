import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { Parcela, StatusParcela } from '../models/parcela.model';

@Injectable({
  providedIn: 'root'
})
export class ParcelasService {
  private parcelasMock: Parcela[] = [
    {
      id: 'P-1000',
      analiseId: 1,
      cliente: 'Ana Clara Souza',
      cpf: '123.456.789-01',
      vencimento: '2026-10-15',
      valor: 1625.5,
      pagamento: '2026-10-14',
      status: 'Paga'
    },
    {
      id: 'P-1001',
      analiseId: 1,
      cliente: 'Ana Clara Souza',
      cpf: '123.456.789-01',
      vencimento: '2026-11-15',
      valor: 1625.5,
      status: 'Em atraso'
    },
    {
      id: 'P-1002',
      analiseId: 1,
      cliente: 'Ana Clara Souza',
      cpf: '123.456.789-01',
      vencimento: '2026-12-15',
      valor: 1625.5,
      status: 'Em atraso'
    },
    {
      id: 'P-1003',
      analiseId: 1,
      cliente: 'Ana Clara Souza',
      cpf: '123.456.789-01',
      vencimento: '2027-01-15',
      valor: 1625.5,
      status: 'Pendente'
    },
    {
      id: 'P-2001',
      analiseId: 4,
      cliente: 'Cliente não cadastrado',
      cpf: '321.654.987-12',
      vencimento: '2026-09-10',
      valor: 1750.8,
      status: 'Em atraso'
    },
    {
      id: 'P-2002',
      analiseId: 4,
      cliente: 'Cliente não cadastrado',
      cpf: '321.654.987-12',
      vencimento: '2026-10-10',
      valor: 1750.8,
      status: 'Em atraso'
    },
    {
      id: 'P-2003',
      analiseId: 4,
      cliente: 'Cliente não cadastrado',
      cpf: '321.654.987-12',
      vencimento: '2026-11-10',
      valor: 1750.8,
      status: 'Em atraso'
    },
    {
      id: 'P-2004',
      analiseId: 4,
      cliente: 'Cliente não cadastrado',
      cpf: '321.654.987-12',
      vencimento: '2026-12-10',
      valor: 1750.8,
      status: 'Em atraso'
    },
    {
      id: 'P-4001',
      analiseId: 4,
      cliente: 'Cliente não cadastrado',
      cpf: '321.654.987-12',
      vencimento: '2026-12-26',
      valor: 1750.8,
      status: 'Pendente'
    }
  ];

  getParcelas(): Observable<Parcela[]> {
    const parcelas = this.parcelasMock.map(parcela => ({
      ...parcela,
      status: this.getStatus(parcela)
    }));
    return of(parcelas).pipe(delay(200));
  }

  registrarPagamento(id: string): Observable<Parcela> {
    const parcela = this.parcelasMock.find(item => item.id === id);
    if (!parcela) {
      return throwError(() => new Error(`Parcela ${id} não encontrada.`));
    }

    parcela.pagamento = new Date().toISOString().slice(0, 10);
    parcela.status = 'Paga';
    return of({ ...parcela }).pipe(delay(200));
  }

  private getStatus(parcela: Parcela): StatusParcela {
    if (parcela.pagamento) {
      return 'Paga';
    }
    return parcela.vencimento < new Date().toISOString().slice(0, 10)
      ? 'Em atraso'
      : 'Pendente';
  }
}

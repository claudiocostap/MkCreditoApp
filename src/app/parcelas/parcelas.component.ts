import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { BoletoSimulado } from '../models/boleto.model';
import { Parcela, StatusParcela } from '../models/parcela.model';
import { BoletosService } from '../services/boletos.service';
import { ParcelasService } from '../services/parcelas.service';
import { BoletoPreviewComponent } from '../boletos/boleto-preview/boleto-preview.component';

@Component({
  selector: 'app-parcelas',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, FormsModule, RouterLink, BoletoPreviewComponent],
  templateUrl: './parcelas.component.html',
  styleUrl: './parcelas.component.css'
})
export class ParcelasComponent implements OnInit {
  parcelas: Parcela[] = [];
  boletos: BoletoSimulado[] = [];
  filtro = '';
  statusFilter: StatusParcela | 'Todas' = 'Todas';
  somenteAtraso = false;
  isLoading = true;
  errorMessage: string | null = null;
  successMessage: string | null = null;
  parcelaEmProcessoId: string | null = null;
  boletoEmProcessoId: string | null = null;
  boletoSelecionado: BoletoSimulado | null = null;

  constructor(
    private parcelasService: ParcelasService,
    private boletosService: BoletosService,
    private route: ActivatedRoute,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.somenteAtraso = this.route.snapshot.data['onlyOverdue'] === true;
    this.carregarParcelas();
  }

  carregarParcelas(): void {
    this.isLoading = true;
    this.errorMessage = null;
    forkJoin({
      parcelas: this.parcelasService.getParcelas(),
      boletos: this.boletosService.getBoletos()
    }).subscribe({
      next: ({ parcelas, boletos }) => {
        this.parcelas = parcelas;
        this.boletos = boletos;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Erro ao carregar parcelas:', error);
        this.errorMessage = 'Não foi possível carregar as parcelas.';
        this.isLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  get parcelasFiltradas(): Parcela[] {
    const termo = this.filtro.trim().toLowerCase();
    return this.parcelas.filter(parcela => {
      const statusCorresponde = this.statusFilter === 'Todas' || parcela.status === this.statusFilter;
      const atrasoCorresponde = !this.somenteAtraso || parcela.status === 'Em atraso';
      const textoCorresponde = !termo ||
        parcela.cliente.toLowerCase().includes(termo) ||
        parcela.cpf.includes(termo) ||
        parcela.id.toLowerCase().includes(termo);
      return statusCorresponde && atrasoCorresponde && textoCorresponde;
    });
  }

  get totalAtrasadas(): number {
    return this.parcelas.filter(parcela => parcela.status === 'Em atraso').length;
  }

  get valorAtrasado(): number {
    return this.parcelas
      .filter(parcela => parcela.status === 'Em atraso')
      .reduce((total, parcela) => total + parcela.valor, 0);
  }

  get totalPendentes(): number {
    return this.parcelas.filter(parcela => parcela.status === 'Pendente').length;
  }

  get totalPagas(): number {
    return this.parcelas.filter(parcela => parcela.status === 'Paga').length;
  }

  get totalBoletosAtivos(): number {
    return this.boletos.filter(boleto => boleto.origem === 'parcela' && boleto.status !== 'Cancelado').length;
  }

  boletoDaParcela(parcelaId: string): BoletoSimulado | undefined {
    return this.boletos.find(
      boleto => boleto.parcelaId === parcelaId && boleto.status !== 'Cancelado'
    );
  }

  diasEmAtraso(vencimento: string): number {
    const hoje = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const dataVencimento = Date.parse(`${vencimento}T00:00:00Z`);
    return Math.max(0, Math.floor((hoje - dataVencimento) / 86_400_000));
  }

  registrarPagamento(parcela: Parcela): void {
    this.parcelaEmProcessoId = parcela.id;
    this.errorMessage = null;
    this.parcelasService.registrarPagamento(parcela.id).subscribe({
      next: parcelaPaga => {
        this.boletosService.sincronizarPagamentoDaParcela(parcela.id);
        this.parcelas = this.parcelas.map(item => item.id === parcelaPaga.id ? parcelaPaga : item);
        this.boletos = this.boletos.map(boleto =>
          boleto.parcelaId === parcela.id && boleto.status !== 'Cancelado'
            ? { ...boleto, status: 'Pago', pagoEm: parcelaPaga.pagamento }
            : boleto
        );
        this.parcelaEmProcessoId = null;
        this.exibirSucesso(`Pagamento registrado para a parcela ${parcela.id}.`);
      },
      error: (error: unknown) => {
        console.error('Erro ao registrar pagamento:', error);
        this.errorMessage = 'Não foi possível registrar o pagamento.';
        this.parcelaEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  gerarBoleto(parcela: Parcela): void {
    this.parcelaEmProcessoId = parcela.id;
    this.errorMessage = null;
    this.boletosService.gerarPorParcela(parcela.id).subscribe({
      next: boleto => {
        if (!this.boletos.some(item => item.id === boleto.id)) {
          this.boletos = [boleto, ...this.boletos];
        }
        this.boletoSelecionado = boleto;
        this.parcelaEmProcessoId = null;
        this.exibirSucesso(`Boleto ${boleto.id} gerado para a parcela ${parcela.id}.`);
      },
      error: (error: Error) => {
        console.error('Erro ao gerar boleto:', error);
        this.errorMessage = error.message || 'Não foi possível gerar o boleto.';
        this.parcelaEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  abrirBoleto(boleto: BoletoSimulado): void {
    this.boletoSelecionado = boleto;
  }

  fecharBoleto(): void {
    this.boletoSelecionado = null;
  }

  pagarBoletoSelecionado(boleto: BoletoSimulado): void {
    this.boletoEmProcessoId = boleto.id;
    this.errorMessage = null;
    this.boletosService.simularPagamento(boleto.id).subscribe({
      next: atualizado => {
        this.boletos = this.boletos.map(item => item.id === atualizado.id ? atualizado : item);
        if (atualizado.parcelaId) {
          this.parcelas = this.parcelas.map(item =>
            item.id === atualizado.parcelaId
              ? { ...item, status: 'Paga', pagamento: atualizado.pagoEm }
              : item
          );
        }
        this.boletoSelecionado = atualizado;
        this.boletoEmProcessoId = null;
        this.exibirSucesso(`Baixa registrada para o boleto ${atualizado.id}.`);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível registrar o pagamento do boleto.';
        this.boletoEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  cancelarBoletoSelecionado(boleto: BoletoSimulado): void {
    this.boletoEmProcessoId = boleto.id;
    this.errorMessage = null;
    this.boletosService.cancelarBoleto(boleto.id).subscribe({
      next: atualizado => {
        this.boletos = this.boletos.map(item => item.id === atualizado.id ? atualizado : item);
        this.boletoSelecionado = atualizado;
        this.boletoEmProcessoId = null;
        this.exibirSucesso(`Boleto ${atualizado.id} cancelado. Você já pode gerar um novo boleto para esta parcela.`);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível cancelar o boleto.';
        this.boletoEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  private exibirSucesso(mensagem: string): void {
    this.successMessage = mensagem;
    this.changeDetector.markForCheck();
    setTimeout(() => {
      if (this.successMessage === mensagem) {
        this.successMessage = null;
        this.changeDetector.markForCheck();
      }
    }, 4000);
  }
}

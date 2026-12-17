import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Parcela, StatusParcela } from '../models/parcela.model';
import { ParcelasService } from '../services/parcelas.service';

@Component({
  selector: 'app-parcelas',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, FormsModule, RouterLink],
  templateUrl: './parcelas.component.html',
  styleUrl: './parcelas.component.css'
})
export class ParcelasComponent implements OnInit {
  parcelas: Parcela[] = [];
  filtro = '';
  statusFilter: StatusParcela | 'Todas' = 'Todas';
  somenteAtraso = false;
  isLoading = true;
  errorMessage: string | null = null;
  successMessage: string | null = null;
  parcelaEmProcessoId: string | null = null;

  constructor(
    private parcelasService: ParcelasService,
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
    this.parcelasService.getParcelas().subscribe({
      next: parcelas => {
        this.parcelas = parcelas;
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
        this.parcelas = this.parcelas.map(item => item.id === parcelaPaga.id ? parcelaPaga : item);
        this.successMessage = `Pagamento da parcela ${parcela.id} registrado.`;
        this.parcelaEmProcessoId = null;
        this.changeDetector.markForCheck();
        setTimeout(() => {
          this.successMessage = null;
          this.changeDetector.markForCheck();
        }, 4000);
      },
      error: (error: unknown) => {
        console.error('Erro ao registrar pagamento:', error);
        this.errorMessage = 'Não foi possível registrar o pagamento.';
        this.parcelaEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }
}

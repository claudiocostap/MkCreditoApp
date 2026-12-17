import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MkCreditoService } from '../../services/mk-credito.service';
import { MkCredito } from '../../models/mk-credito.model';
import { PaginatedResponse } from '../../models/paginated-response.model';

@Component({
  selector: 'app-analise-credito-lista',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CurrencyPipe,
    DatePipe
  ],
  templateUrl: './analise-credito-lista.component.html',
  styleUrls: ['./analise-credito-lista.component.css']
})
export class AnaliseCreditoListaComponent implements OnInit {
  analises: MkCredito[] = [];
  searchTerm: string = '';
  statusFilter: string = 'TODOS';
  successMessage: string | null = null;
  errorMessage: string | null = null;

  constructor(
    private mkCreditoService: MkCreditoService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadAnalises();
  }

  loadAnalises(): void {
    this.mkCreditoService.getAnalises().subscribe({
      next: (response: PaginatedResponse<MkCredito>) => {
        this.analises = response.content;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Erro ao carregar análises:', error);
        this.showErrorMessage('Erro ao carregar a lista de análises.');
      }
    });
  }

  get analisesFiltradas(): MkCredito[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.analises.filter(item => {
      const matchesStatus = this.statusFilter === 'TODOS' || item.status === this.statusFilter;
      const matchesSearch = !term ||
        item.cpf.toLowerCase().includes(term) ||
        String(item.id || '').includes(term);
      return matchesStatus && matchesSearch;
    });
  }

  get totalPropostas(): number {
    return this.analises.length;
  }

  get totalVolumeFinanciado(): number {
    return this.analises.reduce((acc, item) => acc + (Number(item.valorFinanciado) || 0), 0);
  }

  get totalAprovadas(): number {
    return this.analises.filter(item => item.status === 'Aprovado').length;
  }

  get totalEmAnalise(): number {
    return this.analises.filter(item => item.status === 'Em Análise').length;
  }

  get totalReprovadas(): number {
    return this.analises.filter(item => item.status === 'Reprovado').length;
  }

  deleteAnalise(id: number): void {
    if (confirm('Tem certeza que deseja excluir esta análise de crédito?')) {
      this.mkCreditoService.deleteAnalise(id).subscribe({
        next: () => {
          this.showSuccessMessage(`Análise #${id} excluída com sucesso.`);
          this.loadAnalises();
        },
        error: (error) => {
          console.error('Erro ao excluir análise:', error);
          this.showErrorMessage('Erro ao excluir a análise.');
        }
      });
    }
  }

  limparFiltros(): void {
    this.searchTerm = '';
    this.statusFilter = 'TODOS';
  }

  clearMessages(): void {
    this.successMessage = null;
    this.errorMessage = null;
  }

  private showSuccessMessage(message: string): void {
    this.clearMessages();
    this.successMessage = message;
    this.changeDetector.markForCheck();
    setTimeout(() => {
      this.successMessage = null;
      this.changeDetector.markForCheck();
    }, 4000);
  }

  private showErrorMessage(message: string): void {
    this.clearMessages();
    this.errorMessage = message;
    this.changeDetector.markForCheck();
  }
}

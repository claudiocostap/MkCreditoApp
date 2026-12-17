import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MkCredito } from '../models/mk-credito.model';
import { Parcela } from '../models/parcela.model';
import { Pessoa } from '../models/pessoa.model';
import { MkCreditoService } from '../services/mk-credito.service';
import { ParcelasService } from '../services/parcelas.service';
import { PessoaService } from '../services/pessoas.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  analises: MkCredito[] = [];
  clientes: Pessoa[] = [];
  parcelas: Parcela[] = [];
  isLoading = true;
  errorMessage: string | null = null;

  constructor(
    private mkCreditoService: MkCreditoService,
    private pessoaService: PessoaService,
    private parcelasService: ParcelasService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    forkJoin({
      analises: this.mkCreditoService.getAnalises(),
      clientes: this.pessoaService.getPessoas(),
      parcelas: this.parcelasService.getParcelas()
    }).subscribe({
      next: ({ analises, clientes, parcelas }) => {
        this.analises = analises.content;
        this.clientes = clientes.content;
        this.parcelas = parcelas;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Erro ao carregar o painel:', error);
        this.errorMessage = 'Não foi possível carregar os indicadores do painel.';
        this.isLoading = false;
        this.changeDetector.markForCheck();
      }
    });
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

  get clientesAtivos(): number {
    return this.clientes.filter(cliente => cliente.ativo).length;
  }

  get volumeAprovado(): number {
    return this.analises
      .filter(item => item.status === 'Aprovado')
      .reduce((total, item) => total + Number(item.valorFinanciado || 0), 0);
  }

  get parcelasAtrasadas(): Parcela[] {
    return this.parcelas.filter(item => item.status === 'Em atraso');
  }

  get valorEmAtraso(): number {
    return this.parcelasAtrasadas.reduce((total, item) => total + item.valor, 0);
  }

  get propostasRecentes(): MkCredito[] {
    return [...this.analises]
      .sort((a, b) => new Date(b.dataAnalise).getTime() - new Date(a.dataAnalise).getTime())
      .slice(0, 4);
  }

  get totalPropostas(): number {
    return this.analises.length;
  }

  get aprovacaoPercentual(): number {
    return this.totalPropostas ? Math.round((this.totalAprovadas / this.totalPropostas) * 100) : 0;
  }

  larguraStatus(status: string): number {
    if (!this.totalPropostas) {
      return 0;
    }
    return (this.analises.filter(item => item.status === status).length / this.totalPropostas) * 100;
  }

  nomeCliente(cpf: string): string {
    return this.clientes.find(cliente => cliente.cpf === cpf)?.nome ?? 'Cliente não cadastrado';
  }
}

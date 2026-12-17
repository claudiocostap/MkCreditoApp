import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { MkCredito } from '../models/mk-credito.model';
import { Parcela } from '../models/parcela.model';
import { Pessoa } from '../models/pessoa.model';
import { MkCreditoService } from '../services/mk-credito.service';
import { ParcelasService } from '../services/parcelas.service';
import { PessoaService } from '../services/pessoas.service';

type TipoRelatorio = 'credito' | 'clientes' | 'parcelas';

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorios.component.html',
  styleUrl: './relatorios.component.css'
})
export class RelatoriosComponent implements OnInit {
  analises: MkCredito[] = [];
  clientes: Pessoa[] = [];
  parcelas: Parcela[] = [];
  tipoRelatorio: TipoRelatorio = 'credito';
  termoBusca = '';
  statusFilter = 'Todos';
  dataInicial = '';
  dataFinal = '';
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
        console.error('Erro ao carregar dados dos relatórios:', error);
        this.errorMessage = 'Não foi possível carregar os dados dos relatórios.';
        this.isLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private nomeCliente(cpf: string): string {
    return this.clientes.find(cliente => cliente.cpf === cpf)?.nome ?? 'Cliente não cadastrado';
  }

  get tituloRelatorio(): string {
    switch (this.tipoRelatorio) {
      case 'clientes': return 'Clientes';
      case 'parcelas': return 'Parcelas e recebimentos';
      default: return 'Análises de crédito';
    }
  }

  get opcoesStatus(): string[] {
    switch (this.tipoRelatorio) {
      case 'clientes': return ['Todos', 'Ativos', 'Inativos'];
      case 'parcelas': return ['Todos', 'Paga', 'Pendente', 'Em atraso'];
      default: return ['Todos', 'Aprovado', 'Em Análise', 'Reprovado'];
    }
  }

  get cabecalhos(): string[] {
    switch (this.tipoRelatorio) {
      case 'clientes': return ['Cliente', 'CPF', 'E-mail', 'Cidade', 'Status'];
      case 'parcelas': return ['Parcela', 'Cliente', 'Vencimento', 'Pagamento', 'Valor', 'Status'];
      default: return ['Proposta', 'Cliente (CPF)', 'Data da análise', 'Valor financiado', 'Parcelas', 'Status'];
    }
  }

  get linhas(): string[][] {
    switch (this.tipoRelatorio) {
      case 'clientes':
        return this.clientesFiltrados.map(cliente => [
          cliente.nome,
          cliente.cpf,
          cliente.email,
          `${cliente.endereco.cidade}/${cliente.endereco.estado}`,
          cliente.ativo ? 'Ativo' : 'Inativo'
        ]);
      case 'parcelas':
        return this.parcelasFiltradas.map(parcela => [
          parcela.id,
          `${parcela.cliente} (${parcela.cpf})`,
          this.formatarData(parcela.vencimento),
          parcela.pagamento ? this.formatarData(parcela.pagamento) : '—',
          this.formatarMoeda(parcela.valor),
          parcela.status
        ]);
      default:
        return this.analisesFiltradas.map(analise => [
          `#${analise.id}`,
          `${this.nomeCliente(analise.cpf)} (${analise.cpf})`,
          this.formatarData(this.dataISO(analise.dataAnalise)),
          this.formatarMoeda(analise.valorFinanciado),
          `${analise.numeroParcelas}x de ${this.formatarMoeda(analise.valorParcela)}`,
          analise.status
        ]);
    }
  }

  get totalRegistros(): number {
    return this.linhas.length;
  }

  get valorTotal(): number {
    if (this.tipoRelatorio === 'clientes') {
      return 0;
    }
    if (this.tipoRelatorio === 'parcelas') {
      return this.parcelasFiltradas.reduce((total, parcela) => total + parcela.valor, 0);
    }
    return this.analisesFiltradas.reduce((total, analise) => total + Number(analise.valorFinanciado || 0), 0);
  }

  get descricaoValorTotal(): string {
    return this.tipoRelatorio === 'parcelas' ? 'Total das parcelas' : 'Volume financiado';
  }

  get dataArquivoRelatorio(): string {
    return new Date().toLocaleDateString('pt-BR');
  }

  get resumoFiltros(): string {
    const filtros: string[] = [];
    if (this.statusFilter !== 'Todos') {
      filtros.push(`Status: ${this.statusFilter}`);
    }
    if (this.tipoRelatorio !== 'clientes' && (this.dataInicial || this.dataFinal)) {
      const inicio = this.dataInicial ? this.formatarData(this.dataInicial) : 'início';
      const fim = this.dataFinal ? this.formatarData(this.dataFinal) : 'hoje';
      filtros.push(`Período: ${inicio} a ${fim}`);
    }
    return filtros.length ? filtros.join(' · ') : 'Todos os registros';
  }

  get labelDataInicial(): string {
    return this.tipoRelatorio === 'parcelas' ? 'Vencimento a partir de' : 'Data inicial';
  }

  get labelDataFinal(): string {
    return this.tipoRelatorio === 'parcelas' ? 'Vencimento até' : 'Data final';
  }

  atualizarTipoRelatorio(): void {
    this.statusFilter = 'Todos';
    this.termoBusca = '';
  }

  limparFiltros(): void {
    this.statusFilter = 'Todos';
    this.termoBusca = '';
    this.dataInicial = '';
    this.dataFinal = '';
  }

  exportarCsv(): void {
    const csvRows = [this.cabecalhos, ...this.linhas];
    const conteudo = '\uFEFF' + csvRows
      .map(row => row.map(value => this.csvCell(value)).join(';'))
      .join('\r\n');
    const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8' });
    const nomeArquivo = `relatorio-${this.tipoRelatorio}-${this.dataArquivo()}.csv`;
    this.baixarArquivo(blob, nomeArquivo);
  }

  exportarPdf(): void {
    window.print();
  }

  private get analisesFiltradas(): MkCredito[] {
    const termo = this.termoBusca.trim().toLowerCase();
    return this.analises.filter(analise => {
      const data = this.dataISO(analise.dataAnalise);
      return (this.statusFilter === 'Todos' || analise.status === this.statusFilter) &&
        this.noPeriodo(data) &&
        (!termo || analise.cpf.toLowerCase().includes(termo) || String(analise.id).includes(termo));
    });
  }

  private get clientesFiltrados(): Pessoa[] {
    const termo = this.termoBusca.trim().toLowerCase();
    return this.clientes.filter(cliente => {
      const status = cliente.ativo ? 'Ativos' : 'Inativos';
      return (this.statusFilter === 'Todos' || status === this.statusFilter) &&
        (!termo ||
          cliente.nome.toLowerCase().includes(termo) ||
          cliente.cpf.includes(termo) ||
          cliente.email.toLowerCase().includes(termo) ||
          cliente.endereco.cidade.toLowerCase().includes(termo));
    });
  }

  private get parcelasFiltradas(): Parcela[] {
    const termo = this.termoBusca.trim().toLowerCase();
    return this.parcelas.filter(parcela =>
      (this.statusFilter === 'Todos' || parcela.status === this.statusFilter) &&
      this.noPeriodo(parcela.vencimento) &&
      (!termo ||
        parcela.cliente.toLowerCase().includes(termo) ||
        parcela.cpf.includes(termo) ||
        parcela.id.toLowerCase().includes(termo))
    );
  }

  private noPeriodo(data: string): boolean {
    return (!this.dataInicial || data >= this.dataInicial) &&
      (!this.dataFinal || data <= this.dataFinal);
  }

  private dataISO(data: Date | string): string {
    return new Date(data).toISOString().slice(0, 10);
  }

  private formatarData(data: string): string {
    if (!data) {
      return '—';
    }
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  private formatarMoeda(valor: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
  }

  private csvCell(value: string): string {
    const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safeValue.replace(/"/g, '""')}"`;
  }

  private dataArquivo(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private baixarArquivo(blob: Blob, nomeArquivo: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

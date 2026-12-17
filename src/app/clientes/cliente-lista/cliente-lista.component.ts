import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PessoaService } from '../../services/pessoas.service';
import { Pessoa } from '../../models/pessoa.model';
import { PaginatedResponse } from '../../models/paginated-response.model';

@Component({
  selector: 'app-cliente-lista',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    DatePipe
  ],
  templateUrl: './cliente-lista.component.html',
  styleUrls: ['./cliente-lista.component.css']
})
export class ClienteListaComponent implements OnInit {
  pessoas: Pessoa[] = [];
  searchTerm: string = '';
  statusFilter: string = 'TODOS';
  successMessage: string | null = null;
  errorMessage: string | null = null;

  constructor(
    private pessoaService: PessoaService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadPessoas();
  }

  loadPessoas(): void {
    this.pessoaService.getPessoas().subscribe({
      next: (response: PaginatedResponse<Pessoa>) => {
        this.pessoas = response.content;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Erro ao carregar pessoas:', error);
        this.showErrorMessage('Erro ao carregar a lista de clientes.');
      }
    });
  }

  get clientesFiltrados(): Pessoa[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.pessoas.filter(p => {
      const matchesStatus =
        this.statusFilter === 'TODOS' ||
        (this.statusFilter === 'ATIVO' && p.ativo) ||
        (this.statusFilter === 'INATIVO' && !p.ativo);

      const matchesSearch = !term ||
        p.nome.toLowerCase().includes(term) ||
        p.cpf.toLowerCase().includes(term) ||
        p.email.toLowerCase().includes(term) ||
        p.endereco.cidade.toLowerCase().includes(term);

      return matchesStatus && matchesSearch;
    });
  }

  get totalClientes(): number {
    return this.pessoas.length;
  }

  get clientesAtivos(): number {
    return this.pessoas.filter(p => p.ativo).length;
  }

  get clientesInativos(): number {
    return this.pessoas.filter(p => !p.ativo).length;
  }

  getIniciais(nome: string): string {
    if (!nome) return '?';
    const partes = nome.trim().split(/\s+/);
    if (partes.length === 1) {
      return partes[0].substring(0, 2).toUpperCase();
    }
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  deletePessoa(id: number): void {
    if (confirm('Tem certeza que deseja excluir este cliente?')) {
      this.pessoaService.deletePessoa(id).subscribe({
        next: () => {
          this.showSuccessMessage('Cliente excluído com sucesso.');
          this.loadPessoas();
        },
        error: (error) => {
          console.error('Erro ao excluir cliente:', error);
          this.showErrorMessage('Erro ao excluir o cliente.');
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

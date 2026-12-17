import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MkCreditoService } from '../../services/mk-credito.service';
import { PessoaService } from '../../services/pessoas.service';
import { MkCredito } from '../../models/mk-credito.model';
import { Pessoa } from '../../models/pessoa.model';
import { PaginatedResponse } from '../../models/paginated-response.model';

@Component({
  selector: 'app-analise-credito-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe
  ],
  templateUrl: './analise-credito-form.component.html',
  styleUrls: ['./analise-credito-form.component.css']
})
export class AnaliseCreditoFormComponent implements OnInit {
  analiseForm: FormGroup;
  clientes: Pessoa[] = [];
  isEditing: boolean = false;
  selectedAnaliseId: number | null = null;
  errorMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private mkCreditoService: MkCreditoService,
    private pessoaService: PessoaService,
    private router: Router,
    private route: ActivatedRoute,
    private changeDetector: ChangeDetectorRef
  ) {
    this.analiseForm = this.fb.group({
      id: [null],
      cpf: ['', [Validators.required, Validators.pattern(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/)]],
      valorEntrada: [0, [Validators.required, Validators.min(0)]],
      valorFinanciado: ['', [Validators.required, Validators.min(1)]],
      numeroParcelas: ['', [Validators.required, Validators.min(1)]],
      valorParcela: [{ value: '', disabled: true }],
      juros: [{ value: 1.99, disabled: true }],
      dataAnalise: [{ value: '', disabled: true }],
      status: ['']
    });
  }

  ngOnInit(): void {
    this.loadClientes();
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.isEditing = true;
      this.selectedAnaliseId = Number(idParam);
      this.loadAnalise(this.selectedAnaliseId);
    }
  }

  loadClientes(): void {
    this.pessoaService.getPessoas().subscribe({
      next: (response: PaginatedResponse<Pessoa>) => {
        this.clientes = response.content;
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Erro ao carregar clientes para seleção rápida:', err);
        this.errorMessage = 'Erro ao carregar clientes para seleção rápida.';
        this.changeDetector.markForCheck();
      }
    });
  }

  loadAnalise(id: number): void {
    this.mkCreditoService.getAnalise(id).subscribe({
      next: (analise) => {
        if (analise) {
          this.analiseForm.patchValue(analise);
        } else {
          this.errorMessage = `Análise #${id} não encontrada.`;
        }
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Erro ao carregar análise:', err);
        this.errorMessage = 'Erro ao carregar os dados da análise.';
        this.changeDetector.markForCheck();
      }
    });
  }

  onClienteSelect(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const cpf = select.value;
    if (cpf) {
      this.analiseForm.patchValue({ cpf });
      this.analiseForm.get('cpf')?.markAsDirty();
    }
  }

  get taxaJurosSimulada(): number {
    const jurosForm = Number(this.analiseForm.getRawValue().juros);
    return jurosForm > 0 ? jurosForm : 1.99;
  }

  get valorEntradaAtual(): number {
    return Number(this.analiseForm.get('valorEntrada')?.value) || 0;
  }

  get valorFinanciadoAtual(): number {
    return Number(this.analiseForm.get('valorFinanciado')?.value) || 0;
  }

  get numeroParcelasAtual(): number {
    return Number(this.analiseForm.get('numeroParcelas')?.value) || 0;
  }

  get parcelaSimulada(): number {
    const pv = this.valorFinanciadoAtual;
    const n = this.numeroParcelasAtual;
    if (pv <= 0 || n <= 0) {
      return 0;
    }
    const i = this.taxaJurosSimulada / 100;
    const pmt = (pv * (i * Math.pow(1 + i, n))) / (Math.pow(1 + i, n) - 1);
    return Number(pmt.toFixed(2));
  }

  get totalPagarSimulado(): number {
    return this.parcelaSimulada * this.numeroParcelasAtual;
  }

  get percentualEntrada(): number {
    const totalOperacao = this.valorEntradaAtual + this.valorFinanciadoAtual;
    if (totalOperacao <= 0) {
      return 0;
    }
    return (this.valorEntradaAtual / totalOperacao) * 100;
  }

  get statusSugerido(): string {
    const statusAtual = this.analiseForm.get('status')?.value;
    if (this.isEditing && statusAtual) {
      return statusAtual;
    }
    if (this.valorFinanciadoAtual <= 0) {
      return 'Aguardando dados';
    }
    return this.valorEntradaAtual >= this.valorFinanciadoAtual * 0.2 ? 'Aprovado' : 'Em Análise';
  }

  saveAnalise(): void {
    this.errorMessage = null;
    if (this.analiseForm.invalid) {
      this.markFormGroupTouched(this.analiseForm);
      this.errorMessage = 'Formulário inválido. Verifique os campos destacados.';
      return;
    }

    const analiseToSave: MkCredito = this.analiseForm.getRawValue();
    const operation = this.isEditing
      ? this.mkCreditoService.updateAnalise(this.selectedAnaliseId!, analiseToSave)
      : this.mkCreditoService.createAnalise(analiseToSave);

    operation.subscribe({
      next: () => {
        this.router.navigate(['/analise-credito']);
      },
      error: (error) => {
        console.error('Erro na operação:', error);
        this.errorMessage = 'Erro ao salvar a análise de crédito. Tente novamente.';
        this.changeDetector.markForCheck();
      }
    });
  }

  limparFormulario(): void {
    this.errorMessage = null;
    if (this.isEditing && this.selectedAnaliseId) {
      this.loadAnalise(this.selectedAnaliseId);
    } else {
      this.analiseForm.reset({ valorEntrada: 0, juros: 1.99, status: '' });
    }
  }

  isInvalid(controlName: string): boolean {
    const control = this.analiseForm.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }
}

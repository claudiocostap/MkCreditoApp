import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  Boleto,
  OrigemBoleto,
  ProvedorBoleto,
  StatusBoleto
} from '../models/boleto.model';
import { Parcela } from '../models/parcela.model';
import { Pessoa } from '../models/pessoa.model';
import { BoletosService } from '../services/boletos.service';
import { ParcelasService } from '../services/parcelas.service';
import { PessoaService } from '../services/pessoas.service';
import { BoletoPreviewComponent } from './boleto-preview/boleto-preview.component';

type ModoEmissao = 'avulso' | 'parcela';

@Component({
  selector: 'app-boletos',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    BoletoPreviewComponent
  ],
  templateUrl: './boletos.component.html',
  styleUrl: './boletos.component.css'
})
export class BoletosComponent implements OnInit {
  boletos: Boleto[] = [];
  parcelas: Parcela[] = [];
  clientes: Pessoa[] = [];

  filtro = '';
  statusFilter: StatusBoleto | 'Todos' = 'Todos';
  origemFilter: OrigemBoleto | 'Todas' = 'Todas';
  provedorFilter: ProvedorBoleto | 'Todos' = 'Todos';

  isLoading = true;
  emitindo = false;
  boletoEmProcessoId: string | null = null;
  errorMessage: string | null = null;
  successMessage: string | null = null;

  mostrarFormulario = false;
  modoEmissao: ModoEmissao = 'avulso';
  boletoSelecionado: Boleto | null = null;

  avulsoForm: FormGroup;
  parcelaForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private boletosService: BoletosService,
    private parcelasService: ParcelasService,
    private pessoaService: PessoaService,
    private changeDetector: ChangeDetectorRef
  ) {
    this.avulsoForm = this.fb.group({
      provedorDestino: ['mercado-pago' as ProvedorBoleto, [Validators.required]],
      pagadorNome: ['', [Validators.required, Validators.minLength(3)]],
      pagadorCpf: ['', [Validators.required, Validators.pattern(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/)]],
      pagadorEmail: ['', [Validators.email]],
      pagadorEndereco: [''],
      descricao: ['', [Validators.required, Validators.minLength(3)]],
      vencimento: [this.dataFutura(7), [Validators.required]],
      valorOriginal: ['', [Validators.required, this.valorMinimoReal(1)]],
      desconto: ['0,00', [this.valorMinimoReal(0)]],
      multaPercentual: [2, [Validators.min(0), Validators.max(20)]],
      jurosDiaPercentual: [0.033, [Validators.min(0), Validators.max(5)]],
      instrucoes: ['Após o vencimento, cobrar multa de 2,00% e juros de 0,033% ao dia.']
    });

    this.parcelaForm = this.fb.group({
      parcelaId: ['', [Validators.required]],
      provedorDestino: ['mercado-pago' as ProvedorBoleto, [Validators.required]],
      vencimento: ['', [Validators.required]],
      desconto: ['0,00', [this.valorMinimoReal(0)]],
      multaPercentual: [2, [Validators.min(0), Validators.max(20)]],
      jurosDiaPercentual: [0.033, [Validators.min(0), Validators.max(5)]],
      instrucoes: ['Após o vencimento, cobrar multa de 2,00% e juros de 0,033% ao dia.']
    });
  }

  ngOnInit(): void {
    this.carregarDados();
  }

  carregarDados(): void {
    this.isLoading = true;
    this.errorMessage = null;
    forkJoin({
      boletos: this.boletosService.getBoletos(),
      parcelas: this.parcelasService.getParcelas(),
      pessoas: this.pessoaService.getPessoas()
    }).subscribe({
      next: ({ boletos, parcelas, pessoas }) => {
        this.boletos = boletos;
        this.parcelas = parcelas;
        this.clientes = pessoas.content;
        this.isLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Erro ao carregar central de boletos:', error);
        this.errorMessage = 'Não foi possível carregar os boletos.';
        this.isLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  get boletosFiltrados(): Boleto[] {
    const termo = this.filtro.trim().toLowerCase();
    return this.boletos.filter(boleto => {
      const statusOk = this.statusFilter === 'Todos' || boleto.status === this.statusFilter;
      const origemOk = this.origemFilter === 'Todas' || boleto.origem === this.origemFilter;
      const provedorOk = this.provedorFilter === 'Todos' || boleto.provedorDestino === this.provedorFilter;
      const textoOk = !termo ||
        boleto.id.toLowerCase().includes(termo) ||
        boleto.pagadorNome.toLowerCase().includes(termo) ||
        boleto.pagadorCpf.includes(termo) ||
        boleto.descricao.toLowerCase().includes(termo) ||
        boleto.linhaDigitavel.includes(termo) ||
        (boleto.parcelaId?.toLowerCase().includes(termo) ?? false);
      return statusOk && origemOk && provedorOk && textoOk;
    });
  }

  get parcelasElegiveis(): Parcela[] {
    return this.parcelas.filter(parcela => {
      if (parcela.status === 'Paga') {
        return false;
      }
      return !this.boletos.some(
        boleto => boleto.parcelaId === parcela.id && boleto.status !== 'Cancelado'
      );
    });
  }

  get parcelaSelecionadaNoForm(): Parcela | undefined {
    const parcelaId = this.parcelaForm.get('parcelaId')?.value;
    return this.parcelasElegiveis.find(item => item.id === parcelaId);
  }

  get totalAtivos(): number {
    return this.boletos.filter(
      boleto => boleto.status === 'Emitido' || boleto.status === 'Vencido'
    ).length;
  }

  get valorEmAberto(): number {
    return this.boletos
      .filter(boleto => boleto.status === 'Emitido' || boleto.status === 'Vencido')
      .reduce((total, boleto) => total + boleto.valorCobrado, 0);
  }

  get totalPagos(): number {
    return this.boletos.filter(boleto => boleto.status === 'Pago').length;
  }

  get valorFinalAvulso(): number {
    const valor = this.parsearValorReal(this.avulsoForm.get('valorOriginal')?.value);
    const desconto = this.parsearValorReal(this.avulsoForm.get('desconto')?.value);
    return Math.max(0, Number((valor - desconto).toFixed(2)));
  }

  get valorFinalParcela(): number {
    const valor = this.parcelaSelecionadaNoForm?.valor ?? 0;
    const desconto = this.parsearValorReal(this.parcelaForm.get('desconto')?.value);
    return Math.max(0, Number((valor - desconto).toFixed(2)));
  }

  abrirEmissao(modo: ModoEmissao): void {
    this.modoEmissao = modo;
    this.mostrarFormulario = true;
    this.errorMessage = null;
    if (modo === 'parcela' && !this.parcelaForm.get('parcelaId')?.value && this.parcelasElegiveis.length) {
      this.selecionarParcelaPorId(this.parcelasElegiveis[0].id);
    }
  }

  fecharEmissao(): void {
    this.mostrarFormulario = false;
  }

  selecionarClienteNoForm(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const cpf = select.value;
    const cliente = this.clientes.find(item => item.cpf === cpf);
    if (!cliente) {
      return;
    }
    const { logradouro, numero, complemento, bairro, cidade, estado, cep } = cliente.endereco;
    const compl = complemento ? ` (${complemento})` : '';
    const endereco = `${logradouro}, ${numero}${compl} - ${bairro}, ${cidade}/${estado} - CEP ${cep}`;

    this.avulsoForm.patchValue({
      pagadorNome: cliente.nome,
      pagadorCpf: cliente.cpf,
      pagadorEmail: cliente.email,
      pagadorEndereco: endereco
    });
  }

  formatarCpfNoForm(): void {
    const control = this.avulsoForm.get('pagadorCpf');
    const digitos = String(control?.value ?? '').replace(/\D/g, '').slice(0, 11);
    if (digitos.length === 11) {
      const formatado = `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9, 11)}`;
      control?.setValue(formatado);
    }
  }

  formatarMoedaNoForm(form: FormGroup, controlName: string): void {
    const control = form.get(controlName);
    const texto = String(control?.value ?? '').trim();
    if (!texto) {
      return;
    }
    const numero = this.parsearValorReal(texto);
    if (!Number.isNaN(numero)) {
      control?.setValue(this.formatarRealSemSimbolo(numero));
    }
  }

  aoTrocarParcela(): void {
    const parcelaId = this.parcelaForm.get('parcelaId')?.value;
    if (parcelaId) {
      this.selecionarParcelaPorId(parcelaId);
    }
  }

  emitirAvulso(): void {
    this.errorMessage = null;
    this.formatarCpfNoForm();
    if (this.avulsoForm.invalid) {
      this.avulsoForm.markAllAsTouched();
      this.errorMessage = 'Verifique os campos obrigatórios do boleto.';
      return;
    }

    const dados = this.avulsoForm.getRawValue();
    const valorOriginal = this.parsearValorReal(dados.valorOriginal);
    const desconto = this.parsearValorReal(dados.desconto);
    if (desconto >= valorOriginal) {
      this.errorMessage = 'O desconto precisa ser menor que o valor original.';
      return;
    }

    this.emitindo = true;
    this.boletosService.criarAvulso({
      provedorDestino: dados.provedorDestino,
      pagadorNome: dados.pagadorNome,
      pagadorCpf: dados.pagadorCpf,
      pagadorEmail: dados.pagadorEmail,
      pagadorEndereco: dados.pagadorEndereco,
      descricao: dados.descricao,
      vencimento: dados.vencimento,
      valorOriginal,
      desconto,
      multaPercentual: Number(dados.multaPercentual || 0),
      jurosDiaPercentual: Number(dados.jurosDiaPercentual || 0),
      instrucoes: dados.instrucoes
    }).subscribe({
      next: boleto => {
        this.boletos = [boleto, ...this.boletos];
        this.boletoSelecionado = boleto;
        this.mostrarFormulario = false;
        this.emitindo = false;
        this.resetarFormAvulso();
        this.exibirSucesso(`Boleto ${boleto.id} gerado com sucesso.`);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível gerar o boleto.';
        this.emitindo = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  emitirDeParcela(): void {
    this.errorMessage = null;
    if (this.parcelaForm.invalid) {
      this.parcelaForm.markAllAsTouched();
      this.errorMessage = 'Selecione uma parcela válida e informe o vencimento.';
      return;
    }

    const dados = this.parcelaForm.getRawValue();
    this.emitindo = true;
    this.boletosService.gerarPorParcela(dados.parcelaId, {
      provedorDestino: dados.provedorDestino,
      vencimento: dados.vencimento,
      desconto: this.parsearValorReal(dados.desconto),
      multaPercentual: Number(dados.multaPercentual || 0),
      jurosDiaPercentual: Number(dados.jurosDiaPercentual || 0),
      instrucoes: dados.instrucoes
    }).subscribe({
      next: boleto => {
        const existe = this.boletos.some(item => item.id === boleto.id);
        this.boletos = existe
          ? this.boletos.map(item => item.id === boleto.id ? boleto : item)
          : [boleto, ...this.boletos];
        this.boletoSelecionado = boleto;
        this.mostrarFormulario = false;
        this.emitindo = false;
        this.parcelaForm.patchValue({ parcelaId: '', vencimento: '', desconto: '0,00' });
        this.exibirSucesso(`Boleto ${boleto.id} gerado para a parcela ${boleto.parcelaId}.`);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível gerar o boleto da parcela.';
        this.emitindo = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  abrirPreview(boleto: Boleto): void {
    this.boletoSelecionado = boleto;
  }

  fecharPreview(): void {
    this.boletoSelecionado = null;
  }

  async copiarLinha(boleto: Boleto): Promise<void> {
    try {
      await navigator.clipboard.writeText(boleto.linhaDigitavel);
      this.exibirSucesso(`Linha digitável do boleto ${boleto.id} copiada.`);
    } catch {
      this.errorMessage = 'Não foi possível copiar a linha digitável.';
      this.changeDetector.markForCheck();
    }
  }

  simularPagamento(boleto: Boleto): void {
    this.boletoEmProcessoId = boleto.id;
    this.errorMessage = null;
    this.boletosService.simularPagamento(boleto.id).subscribe({
      next: atualizado => {
        this.boletos = this.boletos.map(item => item.id === atualizado.id ? atualizado : item);
        if (atualizado.parcelaId) {
          this.parcelas = this.parcelas.map(p =>
            p.id === atualizado.parcelaId ? { ...p, status: 'Paga', pagamento: atualizado.pagoEm } : p
          );
        }
        if (this.boletoSelecionado?.id === atualizado.id) {
          this.boletoSelecionado = atualizado;
        }
        this.boletoEmProcessoId = null;
        this.exibirSucesso(
          atualizado.parcelaId
            ? `Baixa registrada no boleto ${atualizado.id} (parcela ${atualizado.parcelaId} paga).`
            : `Baixa registrada no boleto ${atualizado.id}.`
        );
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível registrar a baixa do boleto.';
        this.boletoEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  cancelarBoleto(boleto: Boleto): void {
    this.boletoEmProcessoId = boleto.id;
    this.errorMessage = null;
    this.boletosService.cancelarBoleto(boleto.id).subscribe({
      next: atualizado => {
        this.boletos = this.boletos.map(item => item.id === atualizado.id ? atualizado : item);
        if (this.boletoSelecionado?.id === atualizado.id) {
          this.boletoSelecionado = atualizado;
        }
        this.boletoEmProcessoId = null;
        this.exibirSucesso(`Boleto ${atualizado.id} cancelado.`);
      },
      error: (error: Error) => {
        this.errorMessage = error.message || 'Não foi possível cancelar o boleto.';
        this.boletoEmProcessoId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  nomeProvedor(provedor: ProvedorBoleto): string {
    return provedor === 'pagarme' ? 'Pagar.me' : 'Mercado Pago';
  }

  podePagarOuCancelar(boleto: Boleto): boolean {
    return boleto.status === 'Emitido' || boleto.status === 'Vencido';
  }

  isInvalid(form: FormGroup, controlName: string): boolean {
    const control = form.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private selecionarParcelaPorId(parcelaId: string): void {
    const parcela = this.parcelasElegiveis.find(item => item.id === parcelaId);
    if (!parcela) {
      return;
    }
    this.parcelaForm.patchValue({
      parcelaId: parcela.id,
      vencimento: parcela.vencimento,
      desconto: '0,00'
    });
  }

  private resetarFormAvulso(): void {
    this.avulsoForm.reset({
      provedorDestino: 'mercado-pago',
      pagadorNome: '',
      pagadorCpf: '',
      pagadorEmail: '',
      pagadorEndereco: '',
      descricao: '',
      vencimento: this.dataFutura(7),
      valorOriginal: '',
      desconto: '0,00',
      multaPercentual: 2,
      jurosDiaPercentual: 0.033,
      instrucoes: 'Após o vencimento, cobrar multa de 2,00% e juros de 0,033% ao dia.'
    });
  }

  private parsearValorReal(valor: unknown): number {
    if (typeof valor === 'number') {
      return Number.isNaN(valor) ? 0 : valor;
    }
    const texto = String(valor ?? '').replace(/R\$/g, '').trim();
    if (!texto) {
      return 0;
    }
    const normalizado = texto.includes(',')
      ? texto.replace(/\./g, '').replace(',', '.')
      : texto;
    const numero = Number(normalizado);
    return Number.isNaN(numero) ? 0 : numero;
  }

  private formatarRealSemSimbolo(valor: number): string {
    return new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(valor);
  }

  private valorMinimoReal(minimo: number): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const texto = String(control.value ?? '').trim();
      if (!texto) {
        return null;
      }
      const numero = this.parsearValorReal(texto);
      return numero < minimo ? { min: { min: minimo, actual: numero } } : null;
    };
  }

  private exibirSucesso(mensagem: string): void {
    this.successMessage = mensagem;
    this.changeDetector.markForCheck();
    setTimeout(() => {
      if (this.successMessage === mensagem) {
        this.successMessage = null;
        this.changeDetector.markForCheck();
      }
    }, 4500);
  }

  private dataFutura(dias: number): string {
    const data = new Date();
    data.setDate(data.getDate() + dias);
    return data.toISOString().slice(0, 10);
  }
}

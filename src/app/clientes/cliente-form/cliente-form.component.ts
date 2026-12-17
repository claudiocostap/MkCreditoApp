import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PessoaService } from '../../services/pessoas.service';
import { Pessoa } from '../../models/pessoa.model';

@Component({
  selector: 'app-cliente-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink
  ],
  templateUrl: './cliente-form.component.html',
  styleUrls: ['./cliente-form.component.css']
})
export class ClienteFormComponent implements OnInit {
  pessoaForm: FormGroup;
  isEditing: boolean = false;
  selectedPessoaId: number | null = null;
  errorMessage: string | null = null;

  readonly estadosBrasileiros: string[] = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
    'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
    'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
  ];

  constructor(
    private fb: FormBuilder,
    private pessoaService: PessoaService,
    private router: Router,
    private route: ActivatedRoute,
    private changeDetector: ChangeDetectorRef
  ) {
    this.pessoaForm = this.fb.group({
      id: [null],
      nome: ['', Validators.required],
      cpf: ['', [Validators.required, Validators.pattern(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/)]],
      rg: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      celular: ['', [Validators.required, Validators.pattern(/^\d{10,11}$/)]],
      dataNascimento: ['', Validators.required],
      endereco: this.fb.group({
        logradouro: ['', Validators.required],
        numero: ['', Validators.required],
        complemento: [''],
        bairro: ['', Validators.required],
        cep: ['', [Validators.required, Validators.pattern(/^\d{5}-?\d{3}$/)]],
        cidade: ['', Validators.required],
        estado: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(2)]]
      }),
      ativo: [true]
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.isEditing = true;
      this.selectedPessoaId = Number(idParam);
      this.loadPessoa(this.selectedPessoaId);
    }
  }

  loadPessoa(id: number): void {
    this.pessoaService.getPessoa(id).subscribe({
      next: (pessoa) => {
        if (pessoa) {
          this.pessoaForm.patchValue(pessoa);
        } else {
          this.errorMessage = `Cliente #${id} não encontrado.`;
        }
        this.changeDetector.markForCheck();
      },
      error: (err) => {
        console.error('Erro ao carregar cliente:', err);
        this.errorMessage = 'Erro ao carregar os dados do cliente.';
        this.changeDetector.markForCheck();
      }
    });
  }

  get enderecoFormGroup(): FormGroup {
    return this.pessoaForm.get('endereco') as FormGroup;
  }

  savePessoa(): void {
    this.errorMessage = null;
    if (this.pessoaForm.invalid) {
      this.markFormGroupTouched(this.pessoaForm);
      this.errorMessage = 'Formulário inválido. Verifique os campos destacados.';
      return;
    }

    const pessoaToSave: Pessoa = this.pessoaForm.value;
    const operation = this.isEditing
      ? this.pessoaService.updatePessoa(this.selectedPessoaId!, pessoaToSave)
      : this.pessoaService.createPessoa(pessoaToSave);

    operation.subscribe({
      next: () => {
        this.router.navigate(['/clientes']);
      },
      error: (error) => {
        console.error('Erro ao salvar cliente:', error);
        this.errorMessage = 'Erro ao salvar os dados do cliente. Tente novamente.';
        this.changeDetector.markForCheck();
      }
    });
  }

  limparFormulario(): void {
    this.errorMessage = null;
    if (this.isEditing && this.selectedPessoaId) {
      this.loadPessoa(this.selectedPessoaId);
    } else {
      this.pessoaForm.reset({ ativo: true });
    }
  }

  isInvalid(controlName: string, formGroup: FormGroup = this.pessoaForm): boolean {
    const control = formGroup.get(controlName);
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

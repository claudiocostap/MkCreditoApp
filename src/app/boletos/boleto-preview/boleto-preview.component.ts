import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Boleto, PayloadIntegracaoBoleto } from '../../models/boleto.model';
import { BoletosService } from '../../services/boletos.service';
import { BarraSvg, gerarBarrasIntercalado2De5 } from '../../utils/febraban-boleto.util';

@Component({
  selector: 'app-boleto-preview',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, DatePipe],
  templateUrl: './boleto-preview.component.html',
  styleUrl: './boleto-preview.component.css'
})
export class BoletoPreviewComponent implements OnChanges {
  @Input() boleto: Boleto | null = null;
  @Input() processando = false;

  @Output() fechar = new EventEmitter<void>();
  @Output() pagar = new EventEmitter<Boleto>();
  @Output() cancelar = new EventEmitter<Boleto>();

  mostrarPayload = false;
  feedback: { tipo: 'success' | 'danger'; mensagem: string } | null = null;
  payloadInfo: PayloadIntegracaoBoleto | null = null;
  barrasSvg: BarraSvg[] = [];
  larguraSvg = 405;

  constructor(
    private boletosService: BoletosService,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnChanges(): void {
    this.feedback = null;
    if (this.boleto) {
      this.payloadInfo = this.boletosService.montarPayloadProvedor(this.boleto);
      const barcode = gerarBarrasIntercalado2De5(this.boleto.codigoBarras);
      this.barrasSvg = barcode.barras;
      this.larguraSvg = barcode.larguraTotal;
    } else {
      this.payloadInfo = null;
      this.barrasSvg = [];
    }
  }

  get podePagarOuCancelar(): boolean {
    return !!this.boleto &&
      this.boleto.status !== 'Pago' &&
      this.boleto.status !== 'Cancelado';
  }

  get nomeProvedor(): string {
    return this.boleto?.provedorDestino === 'pagarme' ? 'Pagar.me' : 'Mercado Pago';
  }

  get payloadJson(): string {
    return this.payloadInfo ? JSON.stringify(this.payloadInfo.payload, null, 2) : '';
  }

  alternarPayload(): void {
    this.mostrarPayload = !this.mostrarPayload;
  }

  imprimir(): void {
    window.print();
  }

  async copiarLinhaDigitavel(): Promise<void> {
    if (!this.boleto) {
      return;
    }
    await this.copiarTexto(this.boleto.linhaDigitavel, 'Linha digitável copiada para a área de transferência.');
  }

  async copiarPayload(): Promise<void> {
    if (!this.payloadJson) {
      return;
    }
    await this.copiarTexto(this.payloadJson, `Payload ${this.nomeProvedor} copiado.`);
  }

  private async copiarTexto(texto: string, mensagemSucesso: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.feedback = { tipo: 'success', mensagem: mensagemSucesso };
    } catch (error) {
      console.error('Erro ao copiar texto:', error);
      this.feedback = {
        tipo: 'danger',
        mensagem: 'Não foi possível copiar. Verifique a permissão da área de transferência do navegador.'
      };
    }
    this.changeDetector.markForCheck();
  }
}

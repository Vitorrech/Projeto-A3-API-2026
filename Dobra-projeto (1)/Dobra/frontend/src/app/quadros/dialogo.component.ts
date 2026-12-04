import { AfterViewInit, Component, ElementRef, OnDestroy, input, output, signal, viewChild } from '@angular/core';
import { mensagemErro } from '../core/sessao';

@Component({
  selector: 'app-dialogo',
  standalone: true,
  template: `
    <dialog #dialogo id="dialogo" aria-labelledby="titulo-dialogo" (close)="fechado.emit()" (cancel)="cancelar($event)">
      <form class="dialog-form" (submit)="enviar($event)" [attr.aria-busy]="pendente() || null">
        <div class="dialog-title"><h2 id="titulo-dialogo">{{ titulo() }}</h2>
          <button type="button" class="icon-button" aria-label="Fechar" [disabled]="pendente()" (click)="dialogo.close()">×</button>
        </div>
        <ng-content />
        <p role="alert" class="feedback error">{{ erro() }}</p>
        <div class="dialog-actions">
          <button type="button" class="quiet-button" [disabled]="pendente()" (click)="dialogo.close()">Cancelar</button>
          <button type="submit" [class]="perigo() ? 'danger-button' : 'primary-button'" [disabled]="pendente()">{{ confirmar() }}</button>
        </div>
      </form>
    </dialog>`
})
export class DialogoComponent implements AfterViewInit, OnDestroy {
  readonly titulo = input.required<string>();
  readonly confirmar = input.required<string>();
  readonly perigo = input(false);
  readonly salvar = input.required<(campos: FormData) => Promise<void>>();
  readonly fechado = output<void>();
  readonly pendente = signal(false);
  readonly erro = signal('');
  private readonly elemento = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  ngAfterViewInit(): void { this.elemento().nativeElement.showModal(); }
  ngOnDestroy(): void { this.elemento().nativeElement.close(); }

  cancelar(evento: Event): void {
    if (this.pendente()) evento.preventDefault();
  }

  async enviar(evento: SubmitEvent): Promise<void> {
    evento.preventDefault();
    if (this.pendente()) return;
    const formulario = evento.currentTarget as HTMLFormElement;
    const invalido = Array.from(formulario.querySelectorAll<HTMLInputElement>('input[required]'))
      .find(campo => !campo.value.trim());
    if (invalido) {
      this.erro.set('Preencha o campo obrigatório.');
      invalido.focus();
      return;
    }
    const dialogo = this.elemento().nativeElement;
    this.pendente.set(true);
    this.erro.set('');
    try {
      await this.salvar()(new FormData(formulario));
      if (dialogo.open) dialogo.close();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    } finally {
      this.pendente.set(false);
    }
  }
}

import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Avisos {
  readonly mensagem = signal('');
  private temporizador?: ReturnType<typeof setTimeout>;

  mostrar(texto: string): void {
    clearTimeout(this.temporizador);
    this.mensagem.set(texto);
    this.temporizador = setTimeout(() => this.mensagem.set(''), 6000);
  }
}

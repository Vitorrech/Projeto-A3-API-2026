import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Avisos } from './core/avisos';
import { Sessao, mensagemErro } from './core/sessao';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <a class="skip" href="#conteudo" (click)="$event.preventDefault(); conteudo.focus()">Pular para o conteúdo</a>
    <header class="topbar"><div class="topbar-in">
      <a class="brand" [routerLink]="noKanban() ? '/quadros' : '/entrar'"
         [attr.aria-label]="noKanban() ? 'Dobra, meus quadros' : 'Dobra, entrar'">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>Dobra
      </a>
      <span class="brand-caption">Kanban pessoal</span>
      @if (noKanban()) {
        <nav aria-label="Conta"><button class="small-button" (click)="sair()" [disabled]="saindo()">Sair</button></nav>
      }
    </div></header>
    <main #conteudo id="conteudo" tabindex="-1"><router-outlet (activate)="conteudo.focus({preventScroll: true})" /></main>
    <div class="notice" role="status" aria-live="polite" aria-atomic="true">{{ avisos.mensagem() }}</div>
  `
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);
  readonly avisos = inject(Avisos);
  readonly saindo = signal(false);
  readonly noKanban = toSignal(this.router.events.pipe(
    filter(evento => evento instanceof NavigationEnd),
    map(evento => evento.urlAfterRedirects.startsWith('/quadros'))
  ), { initialValue: false });

  async sair() {
    this.saindo.set(true);
    try {
      await this.sessao.sair();
      await this.router.navigateByUrl('/entrar', { replaceUrl: true });
    } catch (erro) {
      this.avisos.mostrar(mensagemErro(erro));
    } finally {
      this.saindo.set(false);
    }
  }
}

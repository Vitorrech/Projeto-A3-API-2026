import { Location } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Sessao, mensagemErro } from '../core/sessao';
import { destinoProtegido } from '../core/rotas-quadros';

@Component({
  standalone: true,
  selector: 'app-auth',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth.component.html',
})
export class AuthComponent {
  private readonly rota = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);
  private readonly destruicao = inject(DestroyRef);
  private readonly local = inject(Location);
  protected readonly modo = this.rota.snapshot.data['modo'] as 'entrar' | 'cadastro' | 'confirmar';
  protected readonly campos = new FormGroup({
    email: new FormControl('', { nonNullable: true }),
    senha: new FormControl('', { nonNullable: true }),
  });
  protected readonly visivel = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly aviso = signal('');
  protected readonly erro = signal(false);

  constructor() {
    const estado: unknown = this.router.currentNavigation()?.extras.state ?? this.local.getState();
    if (this.modo !== 'cadastro' && estado && typeof estado === 'object' &&
        'email' in estado && typeof estado.email === 'string') {
      this.campos.controls.email.setValue(estado.email);
    }
  }

  protected get retorno(): string | null {
    return destinoProtegido(this.rota.snapshot.queryParamMap.get('returnUrl'));
  }

  protected async enviar(): Promise<void> {
    if (this.ocupado()) return;
    const email = this.campos.controls.email.value.trim();
    const senha = this.campos.controls.senha.value;
    this.erro.set(false);
    this.aviso.set('');
    this.ocupado.set(true);
    try {
      if (this.modo === 'cadastro') {
        if ([...senha].length < 8) throw new Error('Use pelo menos 8 caracteres na senha.');
        await this.sessao.cadastrar(email, senha);
        if (!this.destruicao.destroyed) {
          await this.router.navigate(['/confirmar'], { state: { email }, queryParams: { returnUrl: this.retorno } });
        }
      } else if (this.modo === 'confirmar') {
        await this.sessao.reenviar(email, senha);
        this.campos.controls.senha.reset();
        this.visivel.set(false);
        this.aviso.set('Solicitação enviada. Confira sua caixa de entrada e a pasta de spam.');
      } else {
        await this.sessao.entrar(email, senha);
        if (!this.destruicao.destroyed) await this.router.navigateByUrl(this.retorno ?? '/quadros', { replaceUrl: true });
      }
    } catch (erro) {
      this.erro.set(true);
      this.aviso.set(mensagemErro(erro));
    } finally {
      this.ocupado.set(false);
    }
  }
}

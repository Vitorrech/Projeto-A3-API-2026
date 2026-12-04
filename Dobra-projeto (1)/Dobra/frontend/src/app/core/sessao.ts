import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Avisos } from './avisos';
import { destinoProtegido } from './rotas-quadros';

interface RespostaSessao {
  access_token: string;
}

export function mensagemErro(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) return 'O serviço está indisponível. Confira a conexão e tente novamente.';
    const corpo: unknown = erro.error;
    if (corpo && typeof corpo === 'object' && 'erro' in corpo && typeof corpo.erro === 'string' && corpo.erro.trim()) {
      return corpo.erro;
    }
    return 'Não foi possível concluir a operação.';
  }
  return erro instanceof Error && erro.message ? erro.message : 'Não foi possível concluir a operação.';
}

@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);
  private jwt: string | null = null;
  private renovacao: Promise<string> | null = null;
  private versao = 0;

  private pedir<T>(acao: string, dados: object = {}, jwt?: string | null): Promise<T> {
    return firstValueFrom(this.http.post<T>('/auth/' + acao, dados, {
      withCredentials: true,
      headers: jwt ? { Authorization: 'Bearer ' + jwt } : {},
    }));
  }

  async entrar(email: string, senha: string): Promise<void> {
    // O login define um novo cookie. Deixe a rotação anterior terminar primeiro.
    await this.renovacao?.catch(() => undefined);
    const sessao = await this.pedir<RespostaSessao>('login', { email, senha });
    this.versao++;
    this.jwt = sessao.access_token;
  }

  async cadastrar(email: string, senha: string): Promise<void> {
    await this.pedir('cadastro', { email, senha });
  }

  async reenviar(email: string, senha: string): Promise<void> {
    await this.pedir('reenviar', { email, senha });
  }

  token(): Promise<string> {
    if (this.jwt) return Promise.resolve(this.jwt);
    if (this.renovacao) return this.renovacao;
    const versao = this.versao;
    const pedido = this.pedir<RespostaSessao>('renovar').then(sessao => {
      if (this.versao !== versao) {
        if (this.jwt) return this.jwt;
        throw new HttpErrorResponse({ status: 401 });
      }
      this.jwt = sessao.access_token;
      return this.jwt;
    }).finally(() => {
      if (this.renovacao === pedido) this.renovacao = null;
    });
    this.renovacao = pedido;
    return pedido;
  }

  renovarSeAtual(jwtAntigo: string): Promise<string> {
    if (this.jwt === jwtAntigo) this.jwt = null;
    return this.token();
  }

  async sair(): Promise<void> {
    await this.renovacao?.catch(() => undefined);
    await this.pedir('logout', {}, this.jwt);
    this.versao++;
    this.jwt = null;
  }

  expirar(): void {
    this.versao++;
    this.jwt = null;
    const retorno = destinoProtegido(this.router.url);
    if (retorno) {
      this.avisos.mostrar('Sua sessão terminou. Entre novamente.');
      void this.router.navigate(['/entrar'], { queryParams: { returnUrl: retorno }, replaceUrl: true });
    }
  }
}

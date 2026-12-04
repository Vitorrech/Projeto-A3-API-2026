import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router, type CanActivateFn, type Routes } from '@angular/router';
import { AuthComponent } from './auth/auth.component';
import { Sessao } from './core/sessao';
import { lerIdDeRota } from './core/rotas-quadros';
import { QuadrosComponent } from './quadros/quadros.component';
import { QuadroComponent } from './quadros/quadro.component';

const requerSessao: CanActivateFn = async (rota) => {
  const sessao = inject(Sessao);
  const router = inject(Router);
  const parametro = rota.paramMap.get('id');
  const id = lerIdDeRota(parametro);
  if (parametro !== null && id === null) return router.createUrlTree(['/quadros']);
  try {
    await sessao.token();
  } catch (erro) {
    if (erro instanceof HttpErrorResponse && erro.status === 401) {
      return router.createUrlTree(['/entrar'], {
        queryParams: id === null ? {} : { returnUrl: '/quadros/' + id }
      });
    }
    // A tela do quadro oferece nova tentativa quando o serviço está indisponível.
  }
  return true;
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: () => inject(Sessao).token().then(() => '/quadros', () => '/entrar') },
  { path: 'entrar', component: AuthComponent, data: { modo: 'entrar' }, title: 'Entrar · Dobra' },
  { path: 'cadastro', component: AuthComponent, data: { modo: 'cadastro' }, title: 'Cadastro · Dobra' },
  { path: 'confirmar', component: AuthComponent, data: { modo: 'confirmar' }, title: 'Confirmação · Dobra' },
  { path: 'quadros', component: QuadrosComponent, canActivate: [requerSessao], title: 'Meus quadros · Dobra' },
  { path: 'quadros/:id', component: QuadroComponent, canActivate: [requerSessao] },
  { path: '**', redirectTo: 'quadros' }
];

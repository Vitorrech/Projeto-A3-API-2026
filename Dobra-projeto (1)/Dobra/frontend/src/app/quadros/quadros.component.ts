import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Avisos } from '../core/avisos';
import { KanbanApi, type Quadro } from '../core/kanban-api';
import { mensagemErro } from '../core/sessao';
import { DialogoComponent } from './dialogo.component';

type AcaoQuadro = { tipo: 'criar' } | { tipo: 'renomear' | 'excluir'; quadro: Quadro };

@Component({
  selector: 'app-quadros',
  standalone: true,
  imports: [RouterLink, DialogoComponent],
  templateUrl: './quadros.component.html'
})
export class QuadrosComponent implements OnInit {
  private readonly api = inject(KanbanApi);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);
  private readonly titulo = inject(Title);
  private readonly ciclo = inject(DestroyRef);
  readonly quadros = signal<Quadro[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal('');
  readonly acao = signal<AcaoQuadro | null>(null);

  ngOnInit(): void {
    this.titulo.setTitle('Meus quadros · Dobra');
    void this.carregar();
  }

  async carregar(): Promise<void> {
    this.carregando.set(true);
    this.erro.set('');
    try {
      this.quadros.set(await this.api.listarQuadros());
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    } finally {
      this.carregando.set(false);
    }
  }

  readonly salvar = async (campos: FormData): Promise<void> => {
    const acao = this.acao();
    if (!acao) return;
    const nome = String(campos.get('nome') ?? '').trim();
    if (acao.tipo === 'criar') {
      const quadro = await this.api.criarQuadro(nome);
      if (!this.ciclo.destroyed) await this.router.navigate(['/quadros', quadro.id]);
    } else if (acao.tipo === 'renomear') {
      const atualizado = await this.api.renomearQuadro(acao.quadro.id, nome);
      if (this.ciclo.destroyed) return;
      this.quadros.update(lista => lista.map(quadro => quadro.id === atualizado.id ? atualizado : quadro));
      this.avisos.mostrar('Nome do quadro atualizado.');
    } else {
      await this.api.excluirQuadro(acao.quadro.id);
      if (this.ciclo.destroyed) return;
      this.quadros.update(lista => lista.filter(quadro => quadro.id !== acao.quadro.id));
      this.avisos.mostrar('Quadro excluído.');
    }
  };
}

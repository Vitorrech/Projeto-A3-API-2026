import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Sessao } from './sessao';

export type Etapa = 'a_fazer' | 'em_andamento' | 'concluido';
export interface Quadro { id: number; nome: string; }
export interface Tarefa {
  id: number;
  quadro_id: number;
  titulo: string;
  descricao: string;
  prazo: string | null;
  etapa: Etapa;
}
export type NovaTarefa = Pick<Tarefa, 'titulo'> & Partial<Pick<Tarefa, 'descricao' | 'prazo'>>;
export type AlteracaoTarefa = Partial<NovaTarefa & Pick<Tarefa, 'etapa'>>;

@Injectable({ providedIn: 'root' })
export class KanbanApi {
  private readonly http = inject(HttpClient);
  private readonly sessao = inject(Sessao);

  listarQuadros() { return this.pedir<Quadro[]>('GET', ''); }
  quadro(id: number) { return this.pedir<Quadro>('GET', this.caminho(id)); }
  criarQuadro(nome: string) { return this.pedir<Quadro>('POST', '', { nome }); }
  renomearQuadro(id: number, nome: string) { return this.pedir<Quadro>('PATCH', this.caminho(id), { nome }); }
  excluirQuadro(id: number) { return this.pedir<void>('DELETE', this.caminho(id)); }

  listarTarefas(quadroId: number) {
    return this.pedir<Tarefa[]>('GET', this.caminho(quadroId) + '/tarefas');
  }
  criarTarefa(quadroId: number, dados: NovaTarefa) {
    return this.pedir<Tarefa>('POST', this.caminho(quadroId) + '/tarefas', dados);
  }
  editarTarefa(quadroId: number, tarefaId: number, dados: AlteracaoTarefa) {
    return this.pedir<Tarefa>('PATCH', this.caminho(quadroId, tarefaId), dados);
  }
  excluirTarefa(quadroId: number, tarefaId: number) {
    return this.pedir<void>('DELETE', this.caminho(quadroId, tarefaId));
  }

  private caminho(quadroId: number, tarefaId?: number): string {
    const quadro = '/' + quadroId;
    return tarefaId === undefined ? quadro : quadro + '/tarefas/' + tarefaId;
  }

  private async pedir<T>(metodo: string, caminho: string, body?: object): Promise<T> {
    const enviar = (token: string) => firstValueFrom(this.http.request<T>(metodo, '/api/quadros' + caminho, {
      body, headers: { Authorization: 'Bearer ' + token }
    }));
    try {
      const token = await this.sessao.token();
      try {
        return await enviar(token);
      } catch (erro) {
        if (!(erro instanceof HttpErrorResponse) || erro.status !== 401) throw erro;
        return await enviar(await this.sessao.renovarSeAtual(token));
      }
    } catch (erro) {
      if (erro instanceof HttpErrorResponse && erro.status === 401) this.sessao.expirar();
      throw erro;
    }
  }
}

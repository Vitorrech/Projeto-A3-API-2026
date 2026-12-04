import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, OnInit, signal, viewChildren } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Avisos } from '../core/avisos';
import { KanbanApi, type Etapa, type Quadro, type Tarefa } from '../core/kanban-api';
import { mensagemErro } from '../core/sessao';
import { lerIdDeRota } from '../core/rotas-quadros';
import { DialogoComponent } from './dialogo.component';

const etapas: ReadonlyArray<{ valor: Etapa; nome: string; simbolo: string }> = [
  { valor: 'a_fazer', nome: 'A fazer', simbolo: 'todo' },
  { valor: 'em_andamento', nome: 'Em andamento', simbolo: 'progress' },
  { valor: 'concluido', nome: 'Concluído', simbolo: 'done' }
];

type AcaoTarefa = { tipo: 'criar' } | { tipo: 'editar' | 'excluir'; tarefa: Tarefa };

const dataCurta = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

@Component({
  selector: 'app-quadro',
  standalone: true,
  imports: [RouterLink, DialogoComponent],
  templateUrl: './quadro.component.html'
})
export class QuadroComponent implements OnInit {
  private readonly api = inject(KanbanApi);
  private readonly rota = inject(ActivatedRoute);
  private readonly titulo = inject(Title);
  private readonly avisos = inject(Avisos);
  private readonly ciclo = inject(DestroyRef);
  private readonly seletores = viewChildren<ElementRef<HTMLSelectElement>>('seletor');
  private readonly injector = inject(Injector);
  private versao = 0;
  readonly etapas = etapas;
  readonly quadro = signal<Quadro | null>(null);
  readonly tarefas = signal<Tarefa[]>([]);
  readonly erro = signal('');
  readonly colunas = computed(() => etapas.map(etapa => ({
    ...etapa,
    tarefas: this.tarefas().filter(tarefa => tarefa.etapa === etapa.valor)
  })));
  readonly acao = signal<AcaoTarefa | null>(null);
  readonly movendo = signal(new Set<number>());
  readonly arrastando = signal<number | null>(null);
  readonly destino = signal<Etapa | null>(null);

  ngOnInit(): void {
    this.rota.paramMap.pipe(takeUntilDestroyed(this.ciclo)).subscribe(parametros => {
      void this.carregar(parametros.get('id'));
    });
  }

  private atual(versao: number): boolean {
    return this.versao === versao && !this.ciclo.destroyed;
  }

  async carregar(parametro = this.rota.snapshot.paramMap.get('id')): Promise<void> {
    const id = lerIdDeRota(parametro);
    const versao = ++this.versao;
    this.quadro.set(null);
    this.tarefas.set([]);
    this.erro.set('');
    this.acao.set(null);
    this.movendo.set(new Set());
    this.fimDoArraste();
    this.titulo.setTitle('Quadro · Dobra');
    if (id === null) { this.erro.set('Quadro não encontrado.'); return; }
    try {
      const [quadro, tarefas] = await Promise.all([this.api.quadro(id), this.api.listarTarefas(id)]);
      if (!this.atual(versao)) return;
      this.quadro.set(quadro);
      this.tarefas.set(tarefas);
      this.titulo.setTitle(quadro.nome + ' · Dobra');
    } catch (erro) {
      if (this.atual(versao)) this.erro.set(mensagemErro(erro));
    }
  }

  formatarPrazo(prazo: string): string {
    return dataCurta.format(new Date(prazo + 'T12:00:00Z'));
  }

  private atualizarTarefa(atualizada: Tarefa): void {
    this.tarefas.update(lista => lista.map(tarefa => tarefa.id === atualizada.id ? atualizada : tarefa));
  }

  readonly salvar = async (campos: FormData): Promise<void> => {
    const versao = this.versao;
    const acao = this.acao();
    const quadro = this.quadro();
    if (!acao || !quadro) return;
    if (acao.tipo === 'excluir') {
      await this.api.excluirTarefa(quadro.id, acao.tarefa.id);
      if (!this.atual(versao)) return;
      this.tarefas.update(lista => lista.filter(tarefa => tarefa.id !== acao.tarefa.id));
      this.avisos.mostrar('Tarefa excluída.');
      return;
    }
    const dados = {
      titulo: String(campos.get('titulo') ?? '').trim(),
      descricao: String(campos.get('descricao') ?? '').trim(),
      prazo: String(campos.get('prazo') ?? '') || null
    };
    if (acao.tipo === 'criar') {
      const nova = await this.api.criarTarefa(quadro.id, dados);
      if (!this.atual(versao)) return;
      this.tarefas.update(lista => [...lista, nova]);
      this.avisos.mostrar('Tarefa criada.');
    } else {
      const etapa = etapas.find(item => item.valor === campos.get('etapa'));
      if (!etapa) throw new Error('Etapa inválida.');
      const atualizada = await this.api.editarTarefa(quadro.id, acao.tarefa.id, { ...dados, etapa: etapa.valor });
      if (!this.atual(versao)) return;
      this.atualizarTarefa(atualizada);
      this.avisos.mostrar('Tarefa atualizada.');
    }
  };

  selecionar(tarefa: Tarefa, seletor: HTMLSelectElement): void {
    const etapa = etapas.find(item => item.valor === seletor.value);
    // Até a API confirmar a gravação, mostra a etapa que está salva.
    seletor.value = tarefa.etapa;
    if (etapa) void this.mover(tarefa, etapa.valor, true);
  }

  iniciarArraste(evento: DragEvent, tarefa: Tarefa): void {
    if (!evento.dataTransfer || this.movendo().has(tarefa.id)) {
      evento.preventDefault();
      return;
    }
    this.arrastando.set(tarefa.id);
    evento.dataTransfer.setData('text/plain', String(tarefa.id));
    evento.dataTransfer.effectAllowed = 'move';
  }

  sobreColuna(evento: DragEvent, etapa: Etapa): void {
    if (!this.arrastando() || !evento.dataTransfer) return;
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'move';
    this.destino.set(etapa);
  }

  sairDaColuna(evento: DragEvent, etapa: Etapa): void {
    const coluna = evento.currentTarget as HTMLElement;
    if (this.destino() === etapa && !(evento.relatedTarget instanceof Node && coluna.contains(evento.relatedTarget))) {
      this.destino.set(null);
    }
  }

  soltar(evento: DragEvent, etapa: Etapa): void {
    if (!this.arrastando()) return;
    evento.preventDefault();
    const tarefa = this.tarefas().find(item => item.id === this.arrastando());
    this.fimDoArraste();
    if (tarefa) void this.mover(tarefa, etapa, false);
  }

  fimDoArraste(): void {
    this.arrastando.set(null);
    this.destino.set(null);
  }

  private async mover(tarefa: Tarefa, etapa: Etapa, restaurarFoco: boolean): Promise<void> {
    const quadro = this.quadro();
    if (!quadro || tarefa.etapa === etapa || this.movendo().has(tarefa.id)) return;
    const versao = this.versao;
    this.movendo.update(pendentes => new Set(pendentes).add(tarefa.id));
    try {
      const atualizada = await this.api.editarTarefa(quadro.id, tarefa.id, { etapa });
      if (this.atual(versao)) {
        this.atualizarTarefa(atualizada);
        this.avisos.mostrar('Tarefa movida para ' + etapas.find(item => item.valor === etapa)!.nome + '.');
      }
    } catch (erro) {
      if (this.atual(versao)) this.avisos.mostrar(mensagemErro(erro));
    } finally {
      if (this.atual(versao)) {
        this.movendo.update(pendentes => {
          const restantes = new Set(pendentes);
          restantes.delete(tarefa.id);
          return restantes;
        });
        if (restaurarFoco) {
          afterNextRender(() => {
            this.seletores().find(ref => ref.nativeElement.dataset['move'] === String(tarefa.id))
              ?.nativeElement.focus({ preventScroll: true });
          }, { injector: this.injector });
        }
      }
    }
  }
}

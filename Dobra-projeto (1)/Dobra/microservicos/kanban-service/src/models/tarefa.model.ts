import type { DataSource, Repository } from 'typeorm';
import { QuadroEntity } from '../entities/quadro.entity.js';
import { TarefaEntity, type TarefaRegistro } from '../entities/tarefa.entity.js';

export type { Etapa } from '../entities/tarefa.entity.js';
export type Tarefa = Pick<TarefaRegistro, 'id' | 'quadro_id' | 'titulo' | 'descricao' | 'prazo' | 'etapa'>;
export type NovaTarefa = Pick<Tarefa, 'titulo'> & Partial<Pick<Tarefa, 'descricao' | 'prazo'>>;
export type AlteracaoTarefa = Partial<Pick<Tarefa, 'titulo' | 'descricao' | 'prazo' | 'etapa'>>;

function paraResposta({ id, quadro_id, titulo, descricao, prazo, etapa }: TarefaRegistro): Tarefa {
  return { id, quadro_id, titulo, descricao, prazo, etapa };
}

export class TarefaModel {
  constructor(private readonly db: DataSource) {}

  async listar(donoId: string, quadroId: number): Promise<Tarefa[] | undefined> {
    const quadro = await this.db.getRepository(QuadroEntity).createQueryBuilder('quadro')
      .leftJoinAndSelect('quadro.tarefas', 'tarefa')
      .where('quadro.id = :quadroId AND quadro.dono_id = :donoId', { quadroId, donoId })
      .orderBy('tarefa.criado_em', 'ASC').addOrderBy('tarefa.id', 'ASC')
      .getOne();
    return quadro?.tarefas.map(paraResposta);
  }

  async buscar(donoId: string, quadroId: number, id: number): Promise<Tarefa | undefined> {
    const tarefa = await this.db.getRepository(TarefaEntity).findOneBy({
      id, quadro_id: quadroId, quadro: { dono_id: donoId }
    });
    if (tarefa) return paraResposta(tarefa);
  }

  private gravarNoQuadro<T>(donoId: string, quadroId: number,
    gravar: (tarefas: Repository<TarefaRegistro>) => Promise<T>): Promise<T | undefined> {
    return this.db.transaction(async (manager) => {
      // Impede a exclusão do quadro entre verificar o dono e gravar o cartão.
      const quadro = await manager.getRepository(QuadroEntity).findOne({
        where: { id: quadroId, dono_id: donoId }, select: { id: true }, lock: { mode: 'pessimistic_read' }
      });
      if (quadro) return gravar(manager.getRepository(TarefaEntity));
    });
  }

  criar(donoId: string, quadroId: number, dados: NovaTarefa): Promise<Tarefa | undefined> {
    return this.gravarNoQuadro(donoId, quadroId, async (tarefas) => {
      const tarefa = tarefas.create({
        quadro_id: quadroId, titulo: dados.titulo, descricao: dados.descricao ?? '',
        prazo: dados.prazo ?? null, etapa: 'a_fazer'
      });
      return paraResposta(await tarefas.save(tarefa));
    });
  }

  editar(donoId: string, quadroId: number, id: number, dados: AlteracaoTarefa): Promise<Tarefa | undefined> {
    return this.gravarNoQuadro(donoId, quadroId, async (tarefas) => {
      const criterio = { quadro_id: quadroId, id };
      const resultado = await tarefas.update(criterio, dados);
      if (resultado.affected) return paraResposta(await tarefas.findOneByOrFail(criterio));
    });
  }

  excluir(donoId: string, quadroId: number, id: number): Promise<{ id: number } | undefined> {
    return this.gravarNoQuadro(donoId, quadroId, async (tarefas) => {
      const resultado = await tarefas.delete({ quadro_id: quadroId, id });
      if (resultado.affected) return { id };
    });
  }
}

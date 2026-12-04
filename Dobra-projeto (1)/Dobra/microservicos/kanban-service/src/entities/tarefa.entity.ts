import { EntitySchema } from 'typeorm';
import type { QuadroRegistro } from './quadro.entity.js';

export type Etapa = 'a_fazer' | 'em_andamento' | 'concluido';

export interface TarefaRegistro {
  id: number;
  quadro_id: number;
  quadro: QuadroRegistro;
  titulo: string;
  descricao: string;
  prazo: string | null;
  etapa: Etapa;
  criado_em: Date;
}

export const TarefaEntity = new EntitySchema<TarefaRegistro>({
  name: 'Tarefa',
  tableName: 'tarefas',
  schema: 'kanban',
  columns: {
    id: { type: 'integer', primary: true, generated: 'increment' },
    quadro_id: { type: 'integer' },
    titulo: { type: 'text' },
    descricao: { type: 'text', default: '' },
    prazo: { type: 'date', nullable: true },
    etapa: { type: 'text', default: 'a_fazer' },
    criado_em: { type: 'timestamptz', default: () => 'now()' }
  },
  relations: {
    quadro: {
      type: 'many-to-one', target: 'Quadro', inverseSide: 'tarefas',
      joinColumn: { name: 'quadro_id', foreignKeyConstraintName: 'tarefas_quadro_id_fkey' },
      nullable: false, onDelete: 'CASCADE'
    }
  },
  checks: [
    { name: 'tarefas_titulo_check', expression: 'length(trim(titulo)) BETWEEN 1 AND 200' },
    { name: 'tarefas_descricao_check', expression: 'length(descricao) <= 5000' },
    { name: 'tarefas_etapa_check', expression: "etapa IN ('a_fazer', 'em_andamento', 'concluido')" }
  ],
  indices: [{ name: 'tarefas_por_quadro', columns: ['quadro_id', 'criado_em', 'id'] }]
});

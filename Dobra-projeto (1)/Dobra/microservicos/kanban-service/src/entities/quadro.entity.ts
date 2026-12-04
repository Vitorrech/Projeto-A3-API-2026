import { EntitySchema } from 'typeorm';
import type { TarefaRegistro } from './tarefa.entity.js';

export interface QuadroRegistro {
  id: number;
  dono_id: string;
  nome: string;
  criado_em: Date;
  tarefas: TarefaRegistro[];
}

export const QuadroEntity = new EntitySchema<QuadroRegistro>({
  name: 'Quadro',
  tableName: 'quadros',
  schema: 'kanban',
  columns: {
    id: { type: 'integer', primary: true, generated: 'increment' },
    dono_id: { type: 'varchar', length: 128 },
    nome: { type: 'text' },
    criado_em: { type: 'timestamptz', default: () => 'now()' }
  },
  relations: {
    tarefas: { type: 'one-to-many', target: 'Tarefa', inverseSide: 'quadro' }
  },
  checks: [
    { name: 'quadros_nome_check', expression: 'length(trim(nome)) BETWEEN 1 AND 120' }
  ],
  indices: [{ name: 'quadros_por_dono', columns: ['dono_id', 'criado_em', 'id'] }]
});

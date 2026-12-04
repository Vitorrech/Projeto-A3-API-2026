import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { controladoresDeQuadro } from '../controllers/quadro.controller.js';
import { controladoresDeTarefa } from '../controllers/tarefa.controller.js';
import { validarId } from '../http.js';
import { QuadroModel } from '../models/quadro.model.js';
import { TarefaModel } from '../models/tarefa.model.js';

export function rotasKanban(db: DataSource) {
  const router = Router();
  const quadros = controladoresDeQuadro(new QuadroModel(db));
  const tarefas = controladoresDeTarefa(new TarefaModel(db));
  router.param('quadroId', validarId);
  router.param('tarefaId', validarId);
  router.route('/quadros').get(quadros.listar).post(quadros.criar);
  router.route('/quadros/:quadroId').get(quadros.buscar).patch(quadros.editar).delete(quadros.excluir);
  router.route('/quadros/:quadroId/tarefas').get(tarefas.listar).post(tarefas.criar);
  router.route('/quadros/:quadroId/tarefas/:tarefaId')
    .get(tarefas.buscar).patch(tarefas.editar).delete(tarefas.excluir);
  return router;
}

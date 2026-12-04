import type { Request } from 'express';
import { encontrado, texto, validarCampos, type RespostaAutenticada } from '../http.js';
import type { QuadroModel } from '../models/quadro.model.js';

type RespostaDeQuadro = RespostaAutenticada<'quadroId'>;

function lerNome(corpo: unknown): string {
  validarCampos(corpo, ['nome']);
  return texto(corpo.nome, 'Nome', 1, 120);
}

export function controladoresDeQuadro(model: QuadroModel) {
  return {
    async listar(_req: Request, res: RespostaAutenticada) {
      res.json(await model.listar(res.locals.donoId));
    },
    async criar(req: Request, res: RespostaAutenticada) {
      res.status(201).json(await model.criar(res.locals.donoId, lerNome(req.body)));
    },
    async buscar(_req: Request, res: RespostaDeQuadro) {
      res.json(encontrado(await model.buscar(res.locals.donoId, res.locals.quadroId)));
    },
    async editar(req: Request, res: RespostaDeQuadro) {
      res.json(encontrado(await model.renomear(res.locals.donoId, res.locals.quadroId, lerNome(req.body))));
    },
    async excluir(_req: Request, res: RespostaDeQuadro) {
      encontrado(await model.excluir(res.locals.donoId, res.locals.quadroId));
      res.sendStatus(204);
    }
  };
}

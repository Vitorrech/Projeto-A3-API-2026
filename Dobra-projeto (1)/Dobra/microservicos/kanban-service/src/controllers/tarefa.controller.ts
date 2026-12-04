import type { Request } from 'express';
import { encontrado, ErroHttp, texto, validarCampos, type RespostaAutenticada } from '../http.js';
import type { AlteracaoTarefa, NovaTarefa, TarefaModel } from '../models/tarefa.model.js';

type RespostaDeQuadro = RespostaAutenticada<'quadroId'>;
type RespostaDeTarefa = RespostaAutenticada<'quadroId' | 'tarefaId'>;

function lerPrazo(valor: unknown): string | null {
  if (valor === null || valor === '') return null;
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !valor.startsWith('0000')) {
    const data = new Date(valor + 'T00:00:00.000Z');
    if (Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor) return valor;
  }
  throw new ErroHttp(400, 'Prazo inválido. Use uma data no formato AAAA-MM-DD.');
}

function camposComuns(corpo: Record<string, unknown>) {
  const dados: Pick<NovaTarefa, 'descricao' | 'prazo'> = {};
  if (Object.hasOwn(corpo, 'descricao')) dados.descricao = texto(corpo.descricao, 'Descrição', 0, 5000);
  if (Object.hasOwn(corpo, 'prazo')) dados.prazo = lerPrazo(corpo.prazo);
  return dados;
}

function lerNovaTarefa(corpo: unknown): NovaTarefa {
  validarCampos(corpo, ['titulo', 'descricao', 'prazo']);
  const titulo = texto(corpo.titulo, 'Título', 1, 200);
  return { titulo, ...camposComuns(corpo) };
}

function lerAlteracao(corpo: unknown): AlteracaoTarefa {
  validarCampos(corpo, ['titulo', 'descricao', 'prazo', 'etapa']);
  const dados: AlteracaoTarefa = camposComuns(corpo);
  if (Object.hasOwn(corpo, 'titulo')) dados.titulo = texto(corpo.titulo, 'Título', 1, 200);
  if (Object.hasOwn(corpo, 'etapa')) {
    const etapa = corpo.etapa;
    if (etapa !== 'a_fazer' && etapa !== 'em_andamento' && etapa !== 'concluido') {
      throw new ErroHttp(400, 'Etapa inválida.');
    }
    dados.etapa = etapa;
  }
  return dados;
}

export function controladoresDeTarefa(model: TarefaModel) {
  return {
    async listar(_req: Request, res: RespostaDeQuadro) {
      res.json(encontrado(await model.listar(res.locals.donoId, res.locals.quadroId)));
    },
    async criar(req: Request, res: RespostaDeQuadro) {
      const dados = lerNovaTarefa(req.body);
      res.status(201).json(encontrado(await model.criar(res.locals.donoId, res.locals.quadroId, dados)));
    },
    async buscar(_req: Request, res: RespostaDeTarefa) {
      res.json(encontrado(await model.buscar(res.locals.donoId, res.locals.quadroId, res.locals.tarefaId)));
    },
    async editar(req: Request, res: RespostaDeTarefa) {
      const dados = lerAlteracao(req.body);
      res.json(encontrado(await model.editar(res.locals.donoId, res.locals.quadroId, res.locals.tarefaId, dados)));
    },
    async excluir(_req: Request, res: RespostaDeTarefa) {
      encontrado(await model.excluir(res.locals.donoId, res.locals.quadroId, res.locals.tarefaId));
      res.sendStatus(204);
    }
  };
}

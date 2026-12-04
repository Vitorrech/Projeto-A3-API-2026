import type { NextFunction, Request, Response } from 'express';

export class ErroHttp extends Error {
  constructor(readonly status: number, mensagem: string) {
    super(mensagem);
  }
}

export function encontrado<T>(recurso: T | null | undefined): T {
  if (!recurso) throw new ErroHttp(404, 'Recurso não encontrado.');
  return recurso;
}

export type RespostaAutenticada<Parametros extends string = never> =
  Response<unknown, { donoId: string } & Record<Parametros, number>>;

export function validarId(_req: Request, res: Response, next: NextFunction, valor: unknown, nome: string) {
  if (typeof valor !== 'string' || !/^[1-9]\d{0,9}$/.test(valor)) {
    throw new ErroHttp(400, 'Identificador inválido.');
  }
  const id = Number(valor);
  if (id > 2147483647) throw new ErroHttp(400, 'Identificador inválido.');
  res.locals[nome] = id;
  next();
}

export function validarCampos(corpo: unknown, permitidos: readonly string[]): asserts corpo is Record<string, unknown> {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo) || !Object.keys(corpo).length) {
    throw new ErroHttp(400, 'Informe os dados da operação.');
  }
  if (Object.keys(corpo).some(campo => !permitidos.includes(campo))) {
    throw new ErroHttp(400, 'Campo desconhecido para esta operação.');
  }
}

export function texto(valor: unknown, campo: string, minimo: number, maximo: number): string {
  if (typeof valor !== 'string' || valor.includes('\0')) throw new ErroHttp(400, `${campo} inválido.`);
  const limpo = valor.trim();
  const tamanho = Array.from(limpo).length;
  if (tamanho < minimo || tamanho > maximo) {
    throw new ErroHttp(400, `${campo} deve ter entre ${minimo} e ${maximo} caracteres.`);
  }
  return limpo;
}

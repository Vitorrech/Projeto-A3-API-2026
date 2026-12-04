import express, { type ErrorRequestHandler } from 'express';
import type { DataSource } from 'typeorm';
import { ErroHttp } from './http.js';
import { autenticar, type VerificadorJwt } from './middleware/autenticar.js';
import { rotasKanban } from './routes/api.routes.js';

interface OpcoesApp {
  db: DataSource;
  auth: VerificadorJwt;
}

const tratarErro: ErrorRequestHandler = (erro: unknown, _req, res, next) => {
  if (res.headersSent) return next(erro);
  if (erro instanceof ErroHttp) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }
  const tipo = erro && typeof erro === 'object' && 'type' in erro ? erro.type : undefined;
  if (tipo === 'entity.parse.failed') {
    res.status(400).json({ erro: 'JSON inválido.' });
    return;
  }
  if (tipo === 'entity.too.large') {
    res.status(413).json({ erro: 'Conteúdo muito extenso.' });
    return;
  }
  if (erro instanceof URIError) {
    res.status(400).json({ erro: 'Endereço inválido.' });
    return;
  }
  const codigo = erro instanceof Error && 'code' in erro ? erro.code : undefined;
  console.error('Falha ao atender a requisição.', codigo ?? (erro instanceof Error ? erro.name : 'erro desconhecido'));
  res.status(500).json({ erro: 'Não foi possível concluir a operação.' });
};

export function criarApp({ db, auth }: OpcoesApp) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, autenticar(auth), express.json({ limit: '64kb' }), rotasKanban(db));
  app.use((_req, res) => { res.status(404).json({ erro: 'Recurso não encontrado.' }); });
  app.use(tratarErro);
  return app;
}

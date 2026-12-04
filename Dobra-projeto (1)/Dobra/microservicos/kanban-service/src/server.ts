import { once } from 'node:events';
import { createServer } from 'node:http';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { criarApp } from './app.js';
import { criarDataSource } from './config/database.js';

const { FIREBASE_PROJECT_ID, PORT = '3002', HOST = '127.0.0.1' } = process.env;
const projectId = FIREBASE_PROJECT_ID?.trim();
if (!projectId) {
  throw new Error('Configure FIREBASE_PROJECT_ID no .env do serviço Kanban.');
}

const auth = getAuth(initializeApp({ projectId }));
const db = criarDataSource(process.env);
const server = createServer(criarApp({ db, auth }));

await db.initialize();
try {
  server.listen(Number(PORT), HOST);
  await once(server, 'listening');
} catch (erro) {
  await db.destroy();
  throw erro;
}
console.log(`API do Kanban em http://localhost:${PORT}`);

let encerrando = false;
function encerrar() {
  if (encerrando) return;
  encerrando = true;
  // Aguarda as requisições em andamento antes de fechar a conexão com o banco.
  server.close(erro => {
    if (erro) process.exitCode = 1;
    db.destroy().catch(() => {
      console.error('Não foi possível fechar a conexão do Kanban.');
      process.exitCode = 1;
    });
  });
}
process.once('SIGTERM', encerrar);
process.once('SIGINT', encerrar);

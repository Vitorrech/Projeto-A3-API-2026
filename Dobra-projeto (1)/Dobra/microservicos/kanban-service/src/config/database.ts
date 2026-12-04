import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { QuadroEntity } from '../entities/quadro.entity.js';
import { TarefaEntity } from '../entities/tarefa.entity.js';

export function criarDataSource(env: NodeJS.ProcessEnv): DataSource {
  if (!env.DATABASE_URL) throw new Error('Configure DATABASE_URL no .env do serviço Kanban.');
  const url = new URL(env.DATABASE_URL);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const semTlsLocal = local && url.searchParams.get('sslmode') === 'disable';
  const supabase = url.hostname.endsWith('.pooler.supabase.com') || /^db\.[a-z0-9-]+\.supabase\.co$/i.test(url.hostname);
  const arquivoCa = env.DATABASE_CA_FILE || (supabase ? new URL('../../supabase-ca.pem', import.meta.url) : undefined);
  // O driver dá precedência aos parâmetros SSL da URL sobre o certificado configurado.
  for (const chave of ['ssl', 'sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
    url.searchParams.delete(chave);
  }
  return new DataSource({
    type: 'postgres',
    url: url.toString(),
    ssl: semTlsLocal ? false : {
      rejectUnauthorized: true,
      ca: arquivoCa ? readFileSync(arquivoCa, 'utf8') : undefined
    },
    connectTimeoutMS: 8000,
    schema: 'kanban',
    synchronize: false,
    invalidWhereValuesBehavior: { null: 'throw', undefined: 'throw' },
    installExtensions: false,
    entities: [QuadroEntity, TarefaEntity],
    poolErrorHandler: (erro: NodeJS.ErrnoException) => {
      console.error('Falha na conexão ociosa com o PostgreSQL.', erro.code ?? erro.name);
    }
  });
}

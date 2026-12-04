import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const frontend = {
  nome: 'Angular', porta: 4200, host: 'localhost', rota: '/', metodo: 'GET',
  diretorio: new URL('../../frontend/', import.meta.url),
  argumentos: ['node_modules/@angular/cli/bin/ng.js', 'serve'],
  reconhecer: async resposta => resposta.ok && (await resposta.text()).includes('<title>Dobra · Kanban pessoal</title>'),
};
const urlFrontend = `http://${frontend.host}:${frontend.porta}`;

const apis = [
  {
    nome: 'auth-service', portaPadrao: 3001, rota: '/auth/renovar', metodo: 'POST',
    headers: { Origin: urlFrontend },
    reconhecer: resposta => resposta.status === 401 && resposta.headers.get('set-cookie')?.startsWith('kanban_refresh=;'),
  },
  {
    nome: 'kanban-service', portaPadrao: 3002, rota: '/api/quadros', metodo: 'GET',
    reconhecer: async resposta => resposta.status === 401 && (await resposta.json()).erro === 'Entre na sua conta para continuar.',
  },
].map(servico => {
  const diretorio = new URL(`../${servico.nome}/`, import.meta.url);
  const arquivoEnv = new URL('.env', diretorio);
  const env = existsSync(arquivoEnv) ? parseEnv(readFileSync(arquivoEnv, 'utf8')) : {};
  return {
    ...servico, diretorio, host: '127.0.0.1', porta: Number(env.PORT || servico.portaPadrao),
    argumentos: ['--env-file-if-exists=.env', 'dist/server.js'],
  };
});
const servicos = [...apis, frontend];

// As duas rotas respondem antes de consultar Firebase ou Postgres quando não há sessão.
async function jaEstaRodando(servico) {
  try {
    const resposta = await fetch(`http://${servico.host}:${servico.porta}${servico.rota}`, {
      method: servico.metodo,
      headers: servico.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(servico === frontend ? 15000 : 3000),
    });
    if (await servico.reconhecer(resposta)) return true;
  } catch (erro) {
    if (erro.cause?.code === 'ECONNREFUSED') return false;
  }
  throw new Error(`A porta ${servico.porta} está ocupada e não respondeu como ${servico.nome}.`);
}

const processos = new Set();
let encerrando = false;

function encerrar(codigo) {
  if (encerrando) return;
  encerrando = true;
  process.exitCode = codigo;
  for (const processo of processos) {
    processo.kill();
  }
}

function iniciar(servico) {
  const { nome, diretorio, porta } = servico;
  const processo = spawn(process.execPath, servico.argumentos, {
    cwd: fileURLToPath(diretorio),
    env: { ...process.env, PORT: String(porta) },
    stdio: 'inherit',
    windowsHide: true,
  });
  processos.add(processo);
  processo.once('error', (erro) => {
    console.error(`Falha ao iniciar ${nome}: ${erro.message}`);
    encerrar(1);
  });
  processo.once('exit', async (codigo) => {
    processos.delete(processo);
    if (encerrando) return;
    // Outra chamada de npm start pode ter ocupado a porta após a primeira consulta.
    if (codigo && await jaEstaRodando(servico).catch(() => false)) {
      console.log(`${nome} já está em execução na porta ${porta}.`);
      return;
    }
    console.error(`${nome} encerrou. Finalizando a aplicação.`);
    encerrar(codigo ?? 1);
  });
}

process.once('SIGINT', () => encerrar(0));
process.once('SIGTERM', () => encerrar(0));

try {
  const ativos = await Promise.all(servicos.map(jaEstaRodando));
  if (ativos.every(Boolean)) {
    console.log(`O Angular já está rodando em ${urlFrontend}. Os dois microsserviços também estão ativos.`);
  } else {
    // O Angular compila a interface pelo ng serve. As APIs usam o build TypeScript.
    if (process.env.npm_execpath && apis.some((_, indice) => !ativos[indice])) {
      execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build', '--workspaces'], {
        cwd: new URL('../', import.meta.url), stdio: 'inherit', windowsHide: true,
      });
    }
    for (const [i, servico] of servicos.entries()) {
      if (ativos[i]) console.log(`${servico.nome} já está em execução na porta ${servico.porta}.`);
      else if (!encerrando) iniciar(servico);
    }
  }
} catch (erro) {
  console.error(erro.message);
  encerrar(1);
}

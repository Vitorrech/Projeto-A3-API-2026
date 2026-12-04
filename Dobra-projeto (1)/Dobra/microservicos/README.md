# Dobra | Kanban pessoal

O Dobra é um projeto de faculdade para organizar tarefas em quadros. Imagine um quadro chamado **Trabalho de faculdade**. Nele, a tarefa **Preparar os slides** começa em **A fazer**, passa para **Em andamento** quando você começa a trabalhar e chega a **Concluído** no dia da entrega.

Cada conta tem seus próprios quadros. Você pode criar e renomear um quadro, adicionar tarefas com descrição e prazo, editar os cartões e movê-los entre colunas arrastando ou escolhendo a etapa no próprio cartão. Ao excluir um quadro, você também exclui as tarefas dele. [Abrir o Dobra no Render](https://front-faculdade-1-0-0.onrender.com)

## O que acontece do cadastro ao primeiro quadro?

1. **Você cria uma conta.** A tela envia o e-mail e a senha à API de autenticação. A API usa o SDK do Firebase para criar a conta e solicitar o envio do e-mail de confirmação.
2. **Você confirma o e-mail e entra.** Abra o link recebido e volte à tela de login. Depois de validar a senha e conferir que o e-mail foi verificado, a API entrega ao navegador um token de identificação (JWT) emitido pelo Firebase.
3. **Você cria um quadro.** Em **Novo quadro**, digite um nome e clique em **Criar quadro**. A interface envia o nome e o token à API do Kanban. A API verifica o token, identifica sua conta e grava o quadro no PostgreSQL associado a você.
4. **Você move uma tarefa.** Ao arrastar **Preparar os slides** para **Em andamento**, a interface pede à API do Kanban que atualize a etapa. Se você recarregar a página, verá o cartão na mesma coluna, porque a alteração ficou salva no banco.

## Como o projeto está organizado?

O projeto tem uma interface e dois microsserviços. Quem usa o Dobra acessa um único endereço. O caminho de cada requisição indica qual serviço deve recebê-la.

| Parte | Responsabilidade | Onde encontrar |
| --- | --- | --- |
| Frontend (Angular e TypeScript) | Exibe as telas de acesso, os quadros e os cartões. Em Docker, o Nginx serve a interface e encaminha as chamadas às APIs. | [Interface](../frontend/src/app/) |
| API de autenticação (Node.js e Express) | Atende as rotas `/auth/`. Cuida do cadastro, da confirmação de e-mail e da sessão com o Firebase Authentication. | [auth-service](auth-service/src/) |
| API do Kanban (Node.js e Express) | Atende as rotas `/api/`. Verifica quem fez a requisição e usa o TypeORM para ler e gravar os quadros e as tarefas. | [kanban-service](kanban-service/src/) |

**Onde ficam os dados?** O Firebase Authentication gerencia as contas e as credenciais de acesso. Apenas a API do Kanban se conecta ao **PostgreSQL hospedado no Supabase**. A tabela `kanban.quadros` guarda o nome do quadro e o identificador do dono no Firebase (`dono_id`). Cada registro de `kanban.tarefas` indica a qual quadro pertence (`quadro_id`). É essa relação que permite buscar só os cartões da pessoa conectada. [Estrutura das tabelas](kanban-service/schema.sql)

As duas APIs usam TypeScript e separam **rotas**, **controllers** e **models**. Ao renomear um quadro, por exemplo, a rota `PATCH /api/quadros/:quadroId` leva o pedido ao controller. Ele valida o novo nome e chama o model, que atualiza o quadro daquele usuário no banco. A interface em Angular cumpre o papel de apresentação.

### Como funciona a autenticação?

A integração com o Firebase fica centralizada em `auth-service/src/config/firebase.ts`. O serviço usa três funções do SDK no fluxo de entrada. [Implementação da autenticação](auth-service/src/config/firebase.ts)

| Função do SDK | O que faz no Dobra |
| --- | --- |
| `createUserWithEmailAndPassword` | Cria a conta no Firebase com o e-mail e a senha informados. |
| `sendEmailVerification` | Solicita o envio do link que a pessoa abre para confirmar o e-mail. |
| `signInWithEmailAndPassword` | Valida o e-mail e a senha. Depois, o Dobra consulta `emailVerified` para decidir se libera a sessão. |

O Angular guarda o token de identificação em memória e o envia à API do Kanban no cabeçalho `Authorization: Bearer <token>`. O Kanban usa o **Firebase Admin SDK** para verificar o token e extrair o identificador do usuário (UID). Assim, mesmo que alguém conheça o número de um quadro de outra pessoa, a API só permite acesso aos quadros do próprio usuário.

Para manter a sessão após recarregar a página ou quando o token expira, o navegador envia um segundo token em um cookie `HttpOnly`. A API de autenticação usa esse token para renovar a sessão. Ao clicar em **Sair**, o Dobra limpa o cookie e o token da interface.

## Como executar no seu computador

Você precisa de acesso à internet, de um projeto no Firebase e de um banco PostgreSQL no Supabase. Para iniciar a aplicação, escolha Docker com Compose ou Node.js com npm. Os dois modos usam os mesmos arquivos de configuração.

### 1. Prepare o Firebase e o banco

- No Firebase, registre um aplicativo Web nas configurações do projeto e localize os valores `apiKey` e `projectId`. Em **Authentication**, ative o provedor **E-mail/senha**. Em **Configurações → Domínios autorizados**, adicione `localhost` para usar o link de confirmação no ambiente local. [Domínios para os links de e-mail](https://firebase.google.com/docs/auth/web/passing-state-in-email-actions)
- No Supabase, abra **Connect** e copie a URL de conexão do **Session pooler**. Preencha a senha do banco e codifique os caracteres especiais da senha para uso em URL. Em um banco novo, execute o script do projeto **uma vez** no SQL Editor para criar as tabelas. [Script SQL](kanban-service/schema.sql) · [Conexões no Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)

### 2. Preencha a configuração local

Abra o PowerShell na pasta que contém `frontend` e `microservicos`. Estes comandos preparam os arquivos de configuração no primeiro uso e preservam os valores de quem já configurou o projeto.

```powershell
cd microservicos
if (!(Test-Path auth-service/.env)) {
    Copy-Item auth-service/.env.example auth-service/.env
}
if (!(Test-Path kanban-service/.env)) {
    Copy-Item kanban-service/.env.example kanban-service/.env
}
```

| Arquivo | Variável | Valor para desenvolvimento |
| --- | --- | --- |
| `auth-service/.env` | `FIREBASE_WEB_API_KEY` | Valor de `apiKey` do aplicativo Web no Firebase. |
| `auth-service/.env` | `FRONTEND_ORIGIN` | `http://localhost:4200` |
| `kanban-service/.env` | `FIREBASE_PROJECT_ID` | Valor de `projectId` do mesmo projeto Firebase. |
| `kanban-service/.env` | `DATABASE_URL` | URL completa do PostgreSQL, com usuário, senha e endereço do banco. |

Os arquivos de exemplo já trazem as portas das APIs e o caminho do certificado público usado na conexão com o Supabase. Guarde os valores reais nos arquivos `.env` locais. [Exemplo do Auth](auth-service/.env.example) · [Exemplo do Kanban](kanban-service/.env.example)

### 3. Inicie a aplicação

**Com Docker**, execute na pasta `microservicos/`, com o Docker em execução.

```sh
docker compose up --build
```

Abra o [Dobra em localhost:4200](http://localhost:4200). O Compose inicia três contêineres e publica a interface na porta 4200. Para encerrar, pressione `Ctrl+C` e execute `docker compose down`. Os quadros continuam salvos no Supabase.

**Com npm**, use Node.js 22.12 ou superior da série 22, ou Node.js 24. No PowerShell, execute na mesma pasta `microservicos/`. No Linux ou macOS, use `npm` no lugar de `npm.cmd`.

```powershell
npm.cmd ci --prefix ../frontend
npm.cmd ci
npm.cmd start
```

O comando `start` inicia o Angular e as duas APIs. A interface abre no mesmo endereço, `http://localhost:4200`. Para testar, crie uma conta, confirme o e-mail e mova uma tarefa entre as colunas.

## Referência das APIs

Os pedidos com corpo usam JSON. As rotas do Kanban exigem o token de identificação do usuário.

| Rota | O que permite fazer |
| --- | --- |
| `POST /auth/cadastro` e `POST /auth/reenviar` | Informar `email` e `senha` para cadastrar a conta ou pedir outro e-mail de confirmação. |
| `POST /auth/login` | Entrar com `email` e `senha` e receber o token de acesso. |
| `POST /auth/renovar` e `POST /auth/logout` | Renovar ou encerrar a sessão do navegador. |
| `/api/quadros` | Listar os quadros (`GET`) ou criar um quadro com `nome` (`POST`). |
| `/api/quadros/:quadroId` | Consultar (`GET`), renomear (`PATCH`) ou excluir (`DELETE`) um quadro. |
| `/api/quadros/:quadroId/tarefas` | Listar tarefas (`GET`) ou criar uma tarefa com `titulo` e, opcionalmente, `descricao` e `prazo` (`POST`). |
| `/api/quadros/:quadroId/tarefas/:tarefaId` | Consultar (`GET`), editar ou mover (`PATCH`) e excluir (`DELETE`) um cartão. |

Por exemplo, se a tarefa `3` pertence ao seu quadro `1`, a interface faz `PATCH /api/quadros/1/tarefas/3` com o corpo `{"etapa":"em_andamento"}` para movê-la à coluna do meio. Os valores aceitos são `a_fazer`, `em_andamento` e `concluido`.

## Publicação das imagens

Para gerar e publicar a versão `1.0.0` em uma conta do Docker Hub, abra o PowerShell **na pasta que contém `frontend` e `microservicos`**. Informe a conta que tem acesso aos três repositórios.

```powershell
$conta = Read-Host "Conta do Docker Hub"
docker build --platform linux/amd64 -t "$conta/micro-auth-faculdade:1.0.0" -f microservicos/auth-service/Dockerfile microservicos
docker build --platform linux/amd64 -t "$conta/micro-kaban-faculdade:1.0.0" -f microservicos/kanban-service/Dockerfile microservicos
docker build --platform linux/amd64 -t "$conta/front-faculdade:1.0.0" frontend

docker login --username $conta
docker push "$conta/micro-auth-faculdade:1.0.0"
docker push "$conta/micro-kaban-faculdade:1.0.0"
docker push "$conta/front-faculdade:1.0.0"
```

No Render, publique uma imagem por serviço. No frontend, use a porta `8080` e configure `AUTH_UPSTREAM` e `KANBAN_UPSTREAM` com as URLs completas das respectivas APIs, sem barra final. O Auth e o Kanban usam as mesmas variáveis da tabela de configuração. No Auth, troque `FRONTEND_ORIGIN` pela URL HTTPS pública do frontend. No Firebase, adicione também o domínio desse frontend aos **Domínios autorizados**, informando apenas o nome do host.

<details>
<summary>Compatibilidade com bancos de uma versão anterior</summary>

Se a coluna `kanban.quadros.dono_id` ainda for do tipo `uuid`, converta-a uma vez para texto para que ela aceite os UIDs do Firebase. Ao migrar as contas, preserve o UID original de cada pessoa para manter o vínculo com os quadros existentes.

```sql
ALTER TABLE kanban.quadros
  ALTER COLUMN dono_id TYPE varchar(128) USING dono_id::text;
```

</details>

import { criarApp } from './app.js'
import { configurarFirebase } from './config/firebase.js'

try {
  const origem = process.env.FRONTEND_ORIGIN ? new URL(process.env.FRONTEND_ORIGIN).origin : undefined
  const provedor = configurarFirebase(process.env)
  const porta = Number(process.env.PORT || 3001)
  criarApp(provedor, origem).listen(porta, process.env.HOST || '127.0.0.1', (erro) => {
    if (erro) {
      const motivo = 'code' in erro ? erro.code : erro.message
      console.error(`Falha ao abrir a porta ${porta} do Auth: ${motivo}`)
      process.exitCode = 1
      return
    }
    console.log('Serviço de autenticação na porta ' + porta)
  })
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : 'Falha ao iniciar o serviço de autenticação.')
  process.exitCode = 1
}

import express, { type ErrorRequestHandler } from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import type { ProvedorAuth } from './config/firebase.js'
import { criarAuthController } from './controllers/auth.controller.js'
import { ErroHttp } from './models/erro.js'
import { SessaoModel } from './models/sessao.model.js'
import { UsuarioModel } from './models/usuario.model.js'
import { criarRotas } from './routes/auth.routes.js'

export function criarApp(provedor: ProvedorAuth, frontendOrigin = 'http://localhost:4200') {
  const app = express()
  app.disable('x-powered-by')
  app.use('/auth', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const origem = req.get('origin')
    if (origem && origem !== frontendOrigin) {
      return res.status(403).json({ erro: 'Origem não autorizada.' })
    }
    next()
  })
  app.use(cors({ origin: frontendOrigin, credentials: true, methods: ['POST', 'OPTIONS'] }))
  app.use(express.json({ limit: '8kb' }))
  app.use(cookieParser())
  const controller = criarAuthController(
    new UsuarioModel(provedor, frontendOrigin),
    new SessaoModel(provedor),
    frontendOrigin,
  )
  app.use('/auth', criarRotas(controller))
  app.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }))
  const tratarErro: ErrorRequestHandler = (erro: unknown, _req, res, _next) => {
    if (erro instanceof ErroHttp) return res.status(erro.status).json({ erro: erro.message })
    if (erro instanceof Error && 'type' in erro) {
      if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' })
      if (erro.type === 'entity.too.large') return res.status(413).json({ erro: 'Dados muito grandes.' })
    }
    res.status(500).json({ erro: 'Não foi possível concluir a operação.' })
  }
  app.use(tratarErro)
  return app
}

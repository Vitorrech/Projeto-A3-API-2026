import { Router } from 'express'
import type { AuthController } from '../controllers/auth.controller.js'

export function criarRotas(controller: AuthController) {
  const rotas = Router()
  rotas.post('/cadastro', controller.cadastrar)
  rotas.post('/reenviar', controller.reenviar)
  rotas.post('/login', controller.entrar)
  rotas.post('/renovar', controller.renovar)
  rotas.post('/logout', controller.sair)
  return rotas
}

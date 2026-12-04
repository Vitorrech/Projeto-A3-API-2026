import type { CookieOptions, RequestHandler, Response } from 'express'
import { ErroHttp } from '../models/erro.js'
import type { Sessao, SessaoModel } from '../models/sessao.model.js'
import type { DadosDaConta, UsuarioModel } from '../models/usuario.model.js'

const COOKIE = 'kanban_refresh'
const MENSAGEM_CONFIRMACAO = 'Se houver um cadastro pendente, você receberá a confirmação por e-mail.'

type AcaoAuth = RequestHandler<Record<string, string>, unknown, DadosDaConta | undefined>
export type AuthController = Record<'cadastrar' | 'reenviar' | 'entrar' | 'renovar' | 'sair', AcaoAuth>

export function criarAuthController(usuarios: UsuarioModel, sessoes: SessaoModel, frontendOrigin: string): AuthController {
  const cookie: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: new URL(frontendOrigin).protocol === 'https:',
    path: '/auth',
  }

  function responderSessao(res: Response, sessao: Sessao) {
    res.cookie(COOKIE, sessao.refresh_token, cookie)
    res.json({
      access_token: sessao.access_token,
      expires_at: sessao.expires_at,
      user: { id: sessao.user.id, email: sessao.user.email },
    })
  }

  return {
    async cadastrar(req, res) {
      await usuarios.cadastrar(req.body)
      res.status(202).json({ mensagem: MENSAGEM_CONFIRMACAO })
    },
    async reenviar(req, res) {
      await usuarios.reenviar(req.body)
      res.status(202).json({ mensagem: MENSAGEM_CONFIRMACAO })
    },
    async entrar(req, res) {
      responderSessao(res, await sessoes.entrar(req.body))
    },
    async renovar(req, res) {
      try {
        responderSessao(res, await sessoes.renovar(req.cookies[COOKIE]))
      } catch (erro) {
        if (erro instanceof ErroHttp && (erro.status === 401 || erro.status === 403)) res.clearCookie(COOKIE, cookie)
        throw erro
      }
    },
    sair(_req, res) {
      res.clearCookie(COOKIE, cookie).status(204).end()
    },
  }
}

import type { ProvedorAuth } from '../config/firebase.js'
import { ErroHttp } from './erro.js'
import { credenciais, type DadosDaConta } from './usuario.model.js'

export interface Sessao {
  access_token: string
  refresh_token: string
  expires_at: number
  user: { id: string; email: string }
}

export class SessaoModel {
  constructor(private readonly firebase: ProvedorAuth) {}

  async entrar(dados: DadosDaConta | undefined): Promise<Sessao> {
    const { email, senha } = credenciais(dados)
    return this.firebase.autenticar(email, senha)
  }

  async renovar(refreshToken: unknown): Promise<Sessao> {
    if (typeof refreshToken !== 'string' || !refreshToken) throw new ErroHttp(401, 'Entre para continuar.')
    return this.firebase.renovar(refreshToken)
  }
}

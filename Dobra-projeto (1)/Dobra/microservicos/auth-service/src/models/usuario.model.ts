import type { ProvedorAuth } from '../config/firebase.js'
import { ErroHttp } from './erro.js'

export interface DadosDaConta {
  email?: unknown
  senha?: unknown
}

export function credenciais(dados: DadosDaConta | undefined): { email: string; senha: string } {
  const email = typeof dados?.email === 'string' ? dados.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErroHttp(400, 'Informe um e-mail válido.')
  }
  const senha = dados?.senha
  if (typeof senha !== 'string' || !senha) throw new ErroHttp(400, 'Informe a senha.')
  return { email, senha }
}

export class UsuarioModel {
  private readonly retorno: string

  constructor(private readonly firebase: ProvedorAuth, frontendOrigin: string) {
    this.retorno = new URL('/#/entrar', frontendOrigin).href
  }

  async cadastrar(dados: DadosDaConta | undefined): Promise<void> {
    const { email, senha } = credenciais(dados)
    if (Array.from(senha).length < 8) throw new ErroHttp(400, 'Use pelo menos 8 caracteres na senha.')
    try {
      await this.firebase.cadastrar(email, senha, this.retorno)
    } catch (erro) {
      if (!(erro instanceof ErroHttp && erro.status === 409)) throw erro
      // Permite repetir um cadastro cujo primeiro envio de e-mail falhou.
      try {
        await this.reenviar({ email, senha })
      } catch (falha) {
        if (!(falha instanceof ErroHttp && falha.status === 401)) throw falha
      }
    }
  }

  async reenviar(dados: DadosDaConta | undefined): Promise<void> {
    const { email, senha } = credenciais(dados)
    await this.firebase.reenviar(email, senha, this.retorno)
  }
}

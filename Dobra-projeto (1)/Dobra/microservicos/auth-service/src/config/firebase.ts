import { randomUUID } from 'node:crypto'
import { deleteApp, FirebaseError, initializeApp, initializeServerApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword, getAuth, getIdTokenResult, inMemoryPersistence,
  initializeAuth, sendEmailVerification, signInWithEmailAndPassword, type Auth, type User,
} from 'firebase/auth'
import { gaxios, OAuth2Client } from 'google-auth-library'
import { ErroHttp } from '../models/erro.js'
import type { Sessao } from '../models/sessao.model.js'

function falhaFirebase(): ErroHttp {
  return new ErroHttp(502, 'Não foi possível concluir a operação no serviço de autenticação.')
}

function erroFirebase(erro: unknown): ErroHttp {
  if (erro instanceof ErroHttp) return erro
  if (erro instanceof FirebaseError) {
    switch (erro.code) {
      case 'auth/email-already-in-use':
        return new ErroHttp(409, 'Esse e-mail já está cadastrado.')
      case 'auth/invalid-email':
        return new ErroHttp(400, 'Informe um e-mail válido.')
      case 'auth/weak-password':
      case 'auth/password-does-not-meet-requirements':
        return new ErroHttp(400, 'A senha não atende aos requisitos do projeto Firebase.')
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/user-disabled':
        return new ErroHttp(401, 'E-mail ou senha incorretos.')
      case 'auth/too-many-requests':
      case 'auth/quota-exceeded':
        return new ErroHttp(429, 'Muitas tentativas. Aguarde um pouco e tente novamente.')
      case 'auth/invalid-user-token':
      case 'auth/user-token-expired':
        return new ErroHttp(401, 'Sua sessão expirou. Entre novamente.')
    }
  }
  return falhaFirebase()
}

// O cookie contém apenas o refresh token. O cliente OAuth faz a troca no Secure Token do Firebase.
class RenovacaoFirebase extends OAuth2Client {
  constructor(chave: string) {
    const url = new URL('https://securetoken.googleapis.com/v1/token')
    url.searchParams.set('key', chave)
    super({ endpoints: { oauth2TokenUrl: url }, transporterOptions: { timeout: 15_000, fetchImplementation: fetch } })
  }

  async trocar(refreshToken: string) {
    try {
      // Usar a resposta da troca preserva um novo refresh token quando o Firebase o rotaciona.
      const { tokens } = await this.refreshToken(refreshToken)
      if (!tokens.id_token || !tokens.refresh_token) throw falhaFirebase()
      return { idToken: tokens.id_token, refreshToken: tokens.refresh_token }
    } catch (erro) {
      if (erro instanceof gaxios.GaxiosError) {
        const resposta = erro.response
        const detalhe = resposta?.data?.error
        const codigo = typeof detalhe === 'string' ? detalhe : detalhe?.message
        if (resposta?.status === 429 || codigo === 'TOO_MANY_ATTEMPTS_TRY_LATER' || codigo === 'QUOTA_EXCEEDED') {
          throw new ErroHttp(429, 'Muitas tentativas. Aguarde um pouco e tente novamente.')
        }
        if (typeof codigo === 'string' && [
          'invalid_grant', 'INVALID_GRANT', 'INVALID_REFRESH_TOKEN', 'TOKEN_EXPIRED',
          'INVALID_ID_TOKEN', 'PROJECT_NUMBER_MISMATCH', 'USER_DISABLED', 'USER_NOT_FOUND',
        ].includes(codigo.split(/[ :]/, 1)[0])) {
          throw new ErroHttp(401, 'Sua sessão expirou. Entre novamente.')
        }
      }
      throw falhaFirebase()
    }
  }
}

async function sessaoVerificada(usuario: User, refreshToken: string): Promise<Sessao> {
  if (!usuario.emailVerified) throw new ErroHttp(403, 'Confirme seu e-mail antes de entrar.')
  if (!usuario.email || !refreshToken) throw falhaFirebase()
  const jwt = await getIdTokenResult(usuario)
  return {
    access_token: jwt.token,
    refresh_token: refreshToken,
    expires_at: Math.floor(Date.parse(jwt.expirationTime) / 1000),
    user: { id: usuario.uid, email: usuario.email },
  }
}

export class FirebaseAuth {
  private readonly renovacao: RenovacaoFirebase

  constructor(private readonly chave: string) {
    this.renovacao = new RenovacaoFirebase(chave)
  }

  private async comAuth<T>(operacao: (auth: Auth) => Promise<T>): Promise<T> {
    // O SDK mantém o usuário atual na instância. Cada operação recebe a sua.
    const app = initializeApp({ apiKey: this.chave }, randomUUID())
    try {
      const auth = initializeAuth(app, { persistence: inMemoryPersistence })
      auth.languageCode = 'pt-BR'
      return await operacao(auth)
    } catch (erro) {
      throw erroFirebase(erro)
    } finally {
      await deleteApp(app)
    }
  }

  cadastrar(email: string, senha: string, retorno: string): Promise<void> {
    return this.comAuth(async (auth) => {
      const { user } = await createUserWithEmailAndPassword(auth, email, senha)
      await sendEmailVerification(user, { url: retorno })
    })
  }

  reenviar(email: string, senha: string, retorno: string): Promise<void> {
    return this.comAuth(async (auth) => {
      const { user } = await signInWithEmailAndPassword(auth, email, senha)
      if (!user.emailVerified) await sendEmailVerification(user, { url: retorno })
    })
  }

  autenticar(email: string, senha: string): Promise<Sessao> {
    return this.comAuth(async (auth) => {
      const { user } = await signInWithEmailAndPassword(auth, email, senha)
      return sessaoVerificada(user, user.refreshToken)
    })
  }

  async renovar(refreshToken: string): Promise<Sessao> {
    const tokens = await this.renovacao.trocar(refreshToken)
    const app = initializeServerApp({ apiKey: this.chave }, { authIdToken: tokens.idToken })
    try {
      const auth = getAuth(app)
      await auth.authStateReady()
      if (!auth.currentUser) throw falhaFirebase()
      return await sessaoVerificada(auth.currentUser, tokens.refreshToken)
    } catch (erro) {
      throw erroFirebase(erro)
    } finally {
      await deleteApp(app)
    }
  }
}

export type ProvedorAuth = Pick<FirebaseAuth, 'cadastrar' | 'reenviar' | 'autenticar' | 'renovar'>

export function configurarFirebase(env: NodeJS.ProcessEnv): ProvedorAuth {
  const chave = env.FIREBASE_WEB_API_KEY?.trim()
  if (!chave) throw new Error('Configure FIREBASE_WEB_API_KEY em microservicos/auth-service/.env.')
  return new FirebaseAuth(chave)
}

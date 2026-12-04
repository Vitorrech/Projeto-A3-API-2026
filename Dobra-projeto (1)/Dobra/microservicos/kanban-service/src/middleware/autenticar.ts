import type { Auth, DecodedIdToken } from 'firebase-admin/auth';
import type { NextFunction, Request } from 'express';
import { ErroHttp, type RespostaAutenticada } from '../http.js';

export type VerificadorJwt = Pick<Auth, 'verifyIdToken'>;
const errosDeToken = new Set([
  'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired', 'auth/id-token-revoked'
]);

export function autenticar(auth: VerificadorJwt) {
  return async (req: Request, res: RespostaAutenticada, next: NextFunction) => {
    const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new ErroHttp(401, 'Entre na sua conta para continuar.');
    let claims: DecodedIdToken;
    try {
      claims = await auth.verifyIdToken(token);
    } catch (erro) {
      const codigo = erro && typeof erro === 'object' && 'code' in erro ? erro.code : undefined;
      if (typeof codigo === 'string' && errosDeToken.has(codigo)) {
        throw new ErroHttp(401, 'Sessão inválida ou expirada.');
      }
      throw new ErroHttp(503, 'O serviço de autenticação está indisponível.');
    }
    if (claims.email_verified !== true) {
      throw new ErroHttp(403, 'Confirme seu e-mail para acessar os quadros.');
    }
    res.locals.donoId = claims.uid;
    next();
  };
}

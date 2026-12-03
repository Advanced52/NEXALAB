import { ForbiddenException, UnauthorizedException, BadGatewayException, BadRequestException } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

type State = { nonce: string; verifier: string; expires: number };
type Identity = { subject: string; username: string; sid?: string; idToken: string; expires: number };
type Options = { prefix: string; landing: string; cookie: string };
const key = (value: string) => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('base64url');
const equal = (left: unknown, right: string) => typeof left === 'string' &&
  Buffer.byteLength(left) === Buffer.byteLength(right) && timingSafeEqual(Buffer.from(left), Buffer.from(right));
const signal = () => AbortSignal.timeout(10000);
const logoutEvent = 'http://schemas.openid.net/event/backchannel-logout';

export function createAdminOidc(options: Options) {
  const mode = process.env.ADMIN_OIDC_MODE ?? 'disabled';
  if (!['disabled','staged','required'].includes(mode)) throw new Error('ADMIN_OIDC_MODE inválido');
  const enabled = mode !== 'disabled';
  const must = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error('Falta '+name);
    return value;
  };
  const origin = enabled ? new URL(must('ADMIN_OIDC_ORIGIN')) : null;
  const issuer = enabled ? new URL(must('ADMIN_OIDC_ISSUER')) : null;
  if (enabled && (origin!.protocol !== 'https:' || issuer!.protocol !== 'https:' ||
      origin!.pathname !== '/' || !issuer!.pathname.endsWith('/') ||
      [origin!,issuer!].some(url=>url.search || url.hash || url.username || url.password))) {
    throw new Error('OIDC requiere un emisor y origen HTTPS canónicos');
  }
  const clientId = enabled ? must('ADMIN_OIDC_CLIENT_ID') : '';
  const clientSecret = enabled ? must('ADMIN_OIDC_CLIENT_SECRET') : '';
  const group = enabled ? must('ADMIN_OIDC_GROUP') : '';
  const cookie = '__Host-'+options.cookie;
  const stateCookie = cookie+'-oauth';
  const states = new Map<string,State>();
  const sessions = new Map<string,Identity>();
  const validation = enabled ? import('jose').then(jose=>({
    verify:jose.jwtVerify, keys:jose.createRemoteJWKSet(new URL('jwks/',issuer!),{timeoutDuration:10000}),
  })) : null;

  if (enabled) setInterval(()=>{
    const now = Date.now();
    for (const map of [states,sessions]) for (const [id,value] of map) if (value.expires<=now) map.delete(id);
  },60000).unref();

  function value(req: Request, name: string) {
    const item = (req.headers.cookie ?? '').split(';').map(part=>part.trim()).find(part=>part.startsWith(name+'='));
    const raw = item?.slice(name.length+1);
    return raw && /^[a-zA-Z0-9_-]{43}$/.test(raw) ? raw : null;
  }
  const put = (res: Response,name: string,value: string,seconds: number) =>
    res.append('Set-Cookie',name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+seconds);

  function current(req: Request): Identity | null {
    const token = value(req,cookie);
    const identity = token ? sessions.get(key(token)) : null;
    return identity && identity.expires>Date.now() ? identity : null;
  }
  function requireOrigin(req: Request) {
    if (req.headers.origin !== origin?.origin || req.headers['x-admin-action'] !== '1')
      throw new ForbiddenException('Origen administrativo inválido.');
  }
  function requireEnabled() {
    if (!enabled) throw new UnauthorizedException('SSO no está habilitado.');
  }
  function start(res: Response) {
    requireEnabled();
    if (states.size>=1000) throw new BadGatewayException('El acceso está ocupado. Intenta nuevamente.');
    const state = random(),nonce = random(),verifier = random();
    states.set(key(state),{nonce,verifier,expires:Date.now()+300000});
    put(res,stateCookie,state,300);
    const authorization = new URL('/application/o/authorize/',issuer!);
    authorization.search = new URLSearchParams({
      response_type:'code',client_id:clientId,redirect_uri:new URL(options.prefix+'/callback',origin!).href,
      scope:'openid profile',nonce,state,code_challenge_method:'S256',
      code_challenge:createHash('sha256').update(verifier).digest('base64url'),
    }).toString();
    res.redirect(303,authorization.href);
  }
  async function callback(req: Request,res: Response,isAllowed: (id:Identity)=>Promise<boolean>) {
    requireEnabled();
    const state = value(req,stateCookie);
    put(res,stateCookie,'',0);
    if (!state || !equal(req.query.state,state)) throw new BadRequestException('Solicitud de acceso inválida.');
    const pending = states.get(key(state));
    states.delete(key(state));
    if (!pending || pending.expires<=Date.now()) throw new BadRequestException('Solicitud de acceso expirada.');
    if (typeof req.query.code!=='string') throw new ForbiddenException('Identity no autorizó el acceso.');
    const endpoint = new URL('/application/o/token/',issuer!);
    let idToken: string;
    let claims: import('jose').JWTPayload;
    try {
      const response = await fetch(endpoint,{
        method:'POST',redirect:'error',signal:signal(),
        body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,
          client_secret:clientSecret,code:req.query.code,code_verifier:pending.verifier,
          redirect_uri:new URL(options.prefix+'/callback',origin!).href}),
      });
      if (!response.ok) throw new Error('Código no aceptado');
      idToken = (await response.json()).id_token as string;
      const verifier = await validation!;
      ({payload:claims}=await verifier.verify(idToken,verifier.keys,
        {issuer:issuer!.href,audience:clientId,algorithms:['RS256'],
          requiredClaims:['sub','iat','exp','nonce'],maxTokenAge:'5 minutes',clockTolerance:5}));
    } catch {
      throw new BadGatewayException('No se pudo verificar la sesión con NexaLabs Identity.');
    }
    if (!equal(claims.nonce,pending.nonce) || (claims.azp && claims.azp!==clientId) ||
        (Array.isArray(claims.aud) && claims.aud.length>1 && claims.azp!==clientId) ||
        !Array.isArray(claims.groups) || !claims.groups.includes(group) ||
        typeof claims.preferred_username!=='string' || !claims.preferred_username ||
        typeof claims.sub!=='string' || !claims.sub)
      throw new ForbiddenException('Tu cuenta de Identity no tiene acceso al panel.');
    const identity: Identity = {subject:claims.sub,username:claims.preferred_username,idToken,
      sid:typeof claims.sid==='string'?claims.sid:undefined,expires:Math.min(claims.exp!*1000,Date.now()+15*60000)};
    if (!await isAllowed(identity)) throw new ForbiddenException('No hay una cuenta administrativa activa vinculada.');
    if (sessions.size>=1000) throw new BadGatewayException('El acceso está ocupado. Intenta nuevamente.');
    const token=random(), previous=value(req,cookie);
    if(previous) sessions.delete(key(previous));
    sessions.set(key(token),identity);
    put(res,cookie,token,Math.max(1,Math.floor((identity.expires-Date.now())/1000)));
    res.redirect(303,new URL(options.landing,origin!).href);
  }
  function logout(req: Request,res: Response) {
    requireEnabled();
    requireOrigin(req);
    const token=value(req,cookie), identity=token?sessions.get(key(token)):null;
    if(token) sessions.delete(key(token));
    put(res,cookie,'',0);
    if(!identity) return {redirect:new URL(options.landing,origin!).href};
    const url=new URL('end-session/',issuer!);
    url.search=new URLSearchParams({id_token_hint:identity.idToken,
      post_logout_redirect_uri:new URL(options.landing,origin!).href}).toString();
    return {redirect:url.href};
  }
  async function backchannel(token: unknown) {
    requireEnabled();
    if(typeof token!=='string' || token.length>16384) throw new BadRequestException('Token de cierre inválido.');
    let claims: import('jose').JWTPayload;
    try{
      const verifier=await validation!;
      ({payload:claims}=await verifier.verify(token,verifier.keys,{issuer:issuer!.href,audience:clientId,
        algorithms:['RS256'],requiredClaims:['iat','jti','events'],maxTokenAge:'2 minutes',clockTolerance:5}));
    }catch{throw new BadRequestException('Token de cierre inválido.');}
    if(!claims.events || !Object.hasOwn(claims.events,logoutEvent) || claims.nonce!==undefined ||
        !(typeof claims.sid==='string' || typeof claims.sub==='string'))
      throw new BadRequestException('Evento de cierre inválido.');
    for(const [id,session] of sessions)
      if(typeof claims.sid==='string' ? claims.sid===session.sid : claims.sub===session.subject) sessions.delete(id);
    return {ok:true};
  }
  return {enabled,required:mode==='required',current,requireOrigin,start,callback,logout,backchannel};
}

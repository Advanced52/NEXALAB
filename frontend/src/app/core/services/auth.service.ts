import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom,tap } from 'rxjs';
import { AuthResponse, AuthUser } from '../models/api.models';
import { ApiService } from './api.service';

const TOKEN_KEY = 'nexalab_token';
const USER_KEY = 'nexalab_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly userSignal = signal<AuthUser | null>(this.readUser());
  private readonly tokenSignal = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly oidc = signal(false);
  readonly oidcSession = signal(false);

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.tokenSignal() || this.oidcSession());
  readonly isAdmin = computed(() => this.userSignal()?.role?.name === 'admin');

  login(email: string, password: string) {
    return this.api.post<AuthResponse>('/auth/login', { email, password }).pipe(
      tap((res) => this.persist(res)),
    );
  }

  async logout() {
    if(this.oidcSession()) {
      const result=await firstValueFrom(this.api.post<{redirect:string}>('/auth/admin/logout',{}));
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      this.tokenSignal.set(null);
      this.userSignal.set(null);
      this.oidcSession.set(false);
      location.assign(result.redirect);
      return;
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    void this.router.navigate(['/admin/login']);
  }

  getAccessToken() {
    return this.tokenSignal();
  }

  private persist(res: AuthResponse) {
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.tokenSignal.set(res.accessToken);
    this.userSignal.set(res.user);
  }

  private readUser(): AuthUser | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
  async readAdminSession() {
    const state=await firstValueFrom(this.api.get<{enabled:boolean;user:AuthUser|null}>('/auth/admin/session'));
    this.oidc.set(state.enabled);
    this.oidcSession.set(!!state.user);
    if(state.user) this.userSignal.set(state.user);
    else if(!this.tokenSignal()) this.userSignal.set(null);
    else if(state.enabled && ['admin','staff'].includes(this.userSignal()?.role?.name ?? '')) {
      try { await firstValueFrom(this.api.get<AuthUser>('/auth/me')); }
      catch(error) {
        if((error as {status?:number}).status!==401) throw error;
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        this.tokenSignal.set(null);
        this.userSignal.set(null);
      }
    }
    return state;
  }

  startIdentity() {
    location.assign(this.api.baseUrl+'/auth/admin/start');
  }
}

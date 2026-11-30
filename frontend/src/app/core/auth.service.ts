import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { API_BASE_URL, AUTH_TOKEN_KEY } from './api';
import {
  AuthResponse,
  AuthUser,
  CompanyRegistration,
  LoginDesafio,
  ProfileUpdatePayload,
  ResetSenhaDesafio,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentUserState = signal<AuthUser | null>(null);
  readonly currentUser = this.currentUserState.asReadonly();

  private pendingPreAuthToken: string | null = null;
  private pendingRememberMe = false;

  constructor(private readonly http: HttpClient) {}

  register(data: CompanyRegistration): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${API_BASE_URL}/auth/register`, data)
      .pipe(tap((response) => this.acceptSession(response, false)));
  }

  login(email: string, senha: string, rememberMe = false): Observable<LoginDesafio> {
    return this.http
      .post<LoginDesafio>(`${API_BASE_URL}/auth/login`, {
        email,
        senha,
        manter_conectado: rememberMe,
      })
      .pipe(tap((desafio) => this.acceptChallenge(desafio, rememberMe)));
  }

  verifyCode(codigo: string): Observable<AuthResponse> {
    const preAuthToken = this.pendingPreAuthToken;
    if (!preAuthToken) {
      throw new Error('Nenhuma verificação pendente. Faça login novamente.');
    }
    return this.http
      .post<AuthResponse>(`${API_BASE_URL}/auth/login/verificar`, {
        pre_auth_token: preAuthToken,
        codigo,
      })
      .pipe(
        tap((response) => {
          this.acceptSession(response, this.pendingRememberMe);
          this.clearChallenge();
        }),
      );
  }

  resendCode(): Observable<LoginDesafio> {
    const preAuthToken = this.pendingPreAuthToken;
    if (!preAuthToken) {
      throw new Error('Nenhuma verificação pendente. Faça login novamente.');
    }
    const rememberMe = this.pendingRememberMe;
    return this.http
      .post<LoginDesafio>(`${API_BASE_URL}/auth/login/reenviar`, {
        pre_auth_token: preAuthToken,
      })
      .pipe(tap((desafio) => this.acceptChallenge(desafio, rememberMe)));
  }

  cancelChallenge(): void {
    this.clearChallenge();
  }

  requestPasswordReset(email: string): Observable<ResetSenhaDesafio> {
    return this.http.post<ResetSenhaDesafio>(`${API_BASE_URL}/auth/senha/esqueci`, {
      email,
    });
  }

  confirmPasswordReset(
    email: string,
    codigo: string,
    novaSenha: string,
  ): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${API_BASE_URL}/auth/senha/redefinir`, {
      email,
      codigo,
      nova_senha: novaSenha,
    });
  }

  hasPendingChallenge(): boolean {
    return this.pendingPreAuthToken !== null;
  }

  logout(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    this.clearChallenge();
    this.currentUserState.set(null);
  }

  loadCurrentUser(): Observable<AuthUser> {
    return this.http
      .get<AuthUser>(`${API_BASE_URL}/auth/me`)
      .pipe(tap((user) => this.currentUserState.set(user)));
  }

  updateProfile(data: ProfileUpdatePayload): Observable<AuthUser> {
    return this.http
      .patch<AuthUser>(`${API_BASE_URL}/auth/me`, data)
      .pipe(tap((user) => this.currentUserState.set(user)));
  }

  uploadProfilePhoto(file: File): Observable<{ foto_perfil: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ foto_perfil: string }>(
      `${API_BASE_URL}/auth/me/foto`,
      formData,
    );
  }

  hasToken(): boolean {
    return this.getStoredToken() !== null;
  }

  private acceptChallenge(desafio: LoginDesafio, rememberMe: boolean): void {
    this.pendingPreAuthToken = desafio.pre_auth_token;
    this.pendingRememberMe = rememberMe;
  }

  private clearChallenge(): void {
    this.pendingPreAuthToken = null;
    this.pendingRememberMe = false;
  }

  private acceptSession(response: AuthResponse, rememberMe = false): void {
    if (typeof sessionStorage === 'undefined') {
      throw new Error('O login requer um navegador com armazenamento de sessão habilitado.');
    }
    if (rememberMe && typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTH_TOKEN_KEY, response.access_token);
    } else {
      sessionStorage.setItem(AUTH_TOKEN_KEY, response.access_token);
    }
    this.currentUserState.set(response.user);
  }

  private getStoredToken(): string | null {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    return (
      sessionStorage.getItem(AUTH_TOKEN_KEY) ??
      (typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null)
    );
  }
}

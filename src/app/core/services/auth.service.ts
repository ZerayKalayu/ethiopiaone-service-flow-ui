import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { User, UserRole, LoginCredentials } from '../models/auth.model';
import { environment } from '../../../environments/environment';

const USER_KEY = 'eth1_user';
const TOKEN_KEY = 'eth1_token';

interface LoginApiResponse {
  token: string;
  tokenType: string;
  user: {
    username: string;
    displayName: string;
    email: string;
    role: UserRole;
    workflowRoles: string[];
  };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  readonly currentUser = signal<User | null>(this.loadStoredUser());
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly userRole = computed(() => this.currentUser()?.role ?? null);
  readonly userDisplayName = computed(() => this.currentUser()?.displayName ?? '');
  readonly userInitials = computed(() => {
    const user = this.currentUser();
    if (!user) return '';
    return user.displayName
      .split(' ')
      .map((n) => n.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  });

  /**
   * Authenticate against POST /api/v1/auth/login.
   * Returns a JWT token on success.
   */
  login(credentials: LoginCredentials): Observable<{ success: boolean; message: string }> {
    const username = credentials.username.trim();
    const password = credentials.password;

    if (!username || !password) {
      return new Observable((obs) => {
        obs.next({ success: false, message: 'Please enter both username and password' });
        obs.complete();
      });
    }

    return this.http.post<LoginApiResponse>(
      `${environment.apiUrl}/auth/login`,
      { username, password }
    ).pipe(
      map((res) => {
        const user: User = {
          id: res.user.username,
          username: res.user.username,
          displayName: res.user.displayName,
          email: res.user.email,
          role: res.user.role,
          workflowRoles: res.user.workflowRoles,
        };
        return { success: true, message: '', user, token: res.token };
      }),
      tap((result: any) => {
        if (result.success) {
          this.currentUser.set(result.user);
          try {
            localStorage.setItem(USER_KEY, JSON.stringify(result.user));
            localStorage.setItem(TOKEN_KEY, result.token);
          } catch {
            // ignore
          }
        }
      })
    ) as Observable<{ success: boolean; message: string }>;
  }

  logout(): void {
    this.currentUser.set(null);
    try {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  hasRole(...roles: UserRole[]): boolean {
    const current = this.currentUser();
    return current !== null && roles.includes(current.role);
  }

  private loadStoredUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (!raw) return null;
      const user = JSON.parse(raw) as User;
      if (user && user.id && user.role) return user;
    } catch {
      // ignore
    }
    return null;
  }
}

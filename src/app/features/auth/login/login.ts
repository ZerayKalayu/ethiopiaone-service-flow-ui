import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly errorMessage = signal('');
  protected readonly isLoading = signal(false);
  protected readonly hidePassword = signal(true);

  onLogin(): void {
    this.errorMessage.set('');
    const user = this.username().trim();
    const pass = this.password();

    if (!user) {
      this.errorMessage.set('Please enter your username');
      return;
    }
    if (!pass) {
      this.errorMessage.set('Please enter your password');
      return;
    }

    this.isLoading.set(true);

    this.auth.login({ username: user, password: pass }).subscribe({
      next: (result) => {
        this.isLoading.set(false);
        if (result.success) {
          const role = this.auth.userRole();
          if (role === 'SUPER_ADMIN') {
            this.router.navigate(['/dashboard']);
          } else if (role === 'AGENCY_OFFICER') {
            this.router.navigate(['/tasks']);
          } else {
            this.router.navigate(['/applications']);
          }
        } else {
          this.errorMessage.set(result.message);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Cannot reach the server. Please try again later.');
      },
    });
  }
}

import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HttpClient } from '@angular/common/http';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { environment } from '../../../../environments/environment';

interface UserRoleEntry {
  id: string;
  username: string;
  workflowRole: string;
  displayName: string;
  email: string;
  active: boolean;
}

@Component({
  selector: 'app-reset-password-page',
  imports: [
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatSnackBarModule,
    PageHeader,
  ],
  templateUrl: './reset-password-page.html',
  styleUrls: ['./reset-password-page.scss'],
})
export class ResetPasswordPage {
  private readonly http = inject(HttpClient);
  private readonly snackBar = inject(MatSnackBar);

  readonly searchUsername = signal('');
  readonly newPassword = signal('');
  readonly isLoading = signal(false);
  readonly isResetting = signal(false);
  readonly hidePassword = signal(true);
  readonly userEntries = signal<UserRoleEntry[]>([]);
  readonly searched = signal(false);

  readonly displayedColumns = ['displayName', 'username', 'workflowRole', 'email'];

  search(): void {
    const username = this.searchUsername().trim();
    if (!username) return;

    this.isLoading.set(true);
    this.searched.set(true);

    this.http.get<UserRoleEntry[]>(
      `${environment.apiUrl}/workflows/roles`,
      { params: { username } }
    ).subscribe({
      next: (entries) => {
        this.userEntries.set(entries);
        this.isLoading.set(false);
      },
      error: () => {
        this.userEntries.set([]);
        this.isLoading.set(false);
      },
    });
  }

  resetPassword(): void {
    const username = this.searchUsername().trim();
    const password = this.newPassword().trim();

    if (!username || !password || password.length < 6) {
      this.snackBar.open('Password must be at least 6 characters.', 'Close', { duration: 3000 });
      return;
    }

    this.isResetting.set(true);

    this.http.post<{ success: boolean; message: string }>(
      `${environment.apiUrl}/auth/reset-password`,
      { username, newPassword: password }
    ).subscribe({
      next: (res) => {
        this.isResetting.set(false);
        if (res.success) {
          this.snackBar.open(`Password reset for "${username}".`, 'Close', { duration: 4000 });
          this.newPassword.set('');
        } else {
          this.snackBar.open(res.message, 'Close', { duration: 4000 });
        }
      },
      error: (err) => {
        this.isResetting.set(false);
        this.snackBar.open(err.error?.message || 'Failed to reset password.', 'Close', { duration: 4000 });
      },
    });
  }

  get currentUserDisplay(): string {
    const entries = this.userEntries();
    return entries.length > 0 ? entries[0].displayName : this.searchUsername();
  }
}

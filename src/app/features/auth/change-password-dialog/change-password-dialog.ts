import { Component, inject, signal } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

export interface ChangePasswordResult {
  success: boolean;
  message: string;
}

@Component({
  selector: 'app-change-password-dialog',
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    FormsModule,
  ],
  templateUrl: './change-password-dialog.html',
  styleUrls: ['./change-password-dialog.scss'],
})
export class ChangePasswordDialog {
  private readonly dialogRef = inject(MatDialogRef<ChangePasswordDialog, ChangePasswordResult>);
  private readonly http = inject(HttpClient);

  readonly oldPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly isLoading = signal(false);
  readonly hideOld = signal(true);
  readonly hideNew = signal(true);

  get passwordsMatch(): boolean {
    return this.newPassword() === this.confirmPassword();
  }

  get isValid(): boolean {
    return this.oldPassword().length > 0
      && this.newPassword().length >= 6
      && this.passwordsMatch;
  }

  submit(): void {
    this.errorMessage.set('');
    this.successMessage.set('');

    if (!this.isValid) {
      this.errorMessage.set('Please fill all fields. New password must be at least 6 characters.');
      return;
    }

    this.isLoading.set(true);
    this.http.post<{ success: boolean; message: string }>(
      `${environment.apiUrl}/auth/change-password`,
      { oldPassword: this.oldPassword(), newPassword: this.newPassword() }
    ).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        if (res.success) {
          this.successMessage.set(res.message);
          setTimeout(() => this.dialogRef.close({ success: true, message: res.message }), 1500);
        } else {
          this.errorMessage.set(res.message);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg = err.error?.message || 'Failed to change password.';
        this.errorMessage.set(msg);
      },
    });
  }

  cancel(): void {
    this.dialogRef.close({ success: false, message: '' });
  }
}

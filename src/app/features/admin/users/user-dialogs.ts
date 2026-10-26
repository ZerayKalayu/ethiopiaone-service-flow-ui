import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * The dialogs behind the user management screen.
 *
 * They collect and validate only; the page performs the calls and reports the
 * outcome, so every write goes through one place.
 */

export const MIN_PASSWORD_LENGTH = 6;

// ---------- Add user ----------

export interface AddUserDialogData {
  roles: string[];
}

export interface AddUserDialogResult {
  username: string;
  displayName: string;
  email: string;
  password: string;
  workflowRole: string;
}

@Component({
  selector: 'app-add-user-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatOptionModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  template: `
    <h2 mat-dialog-title>Add user</h2>
    <mat-dialog-content>
      <p class="hint">
        A new user needs a password. Adding a role to an existing user does not.
      </p>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Username</mat-label>
          <input matInput name="username" [(ngModel)]="username" required
                 autocomplete="off" placeholder="e.g. t.admassu" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Display name</mat-label>
          <input matInput name="displayName" [(ngModel)]="displayName" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Email</mat-label>
          <input matInput name="email" [(ngModel)]="email" type="email" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Password</mat-label>
          <input matInput name="password" [(ngModel)]="password" required
                 [type]="hidePassword() ? 'password' : 'text'"
                 [minlength]="minLength" autocomplete="new-password" />
          <button mat-icon-button matSuffix type="button" (click)="togglePassword()"
                  [matTooltip]="hidePassword() ? 'Show password' : 'Hide password'">
            <mat-icon>{{ hidePassword() ? 'visibility' : 'visibility_off' }}</mat-icon>
          </button>
          <mat-hint>At least {{ minLength }} characters.</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Workflow role</mat-label>
          <mat-select name="workflowRole" [(ngModel)]="workflowRole" required>
            @for (role of data.roles; track role) {
              <mat-option [value]="role">{{ role }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!isValid" (click)="save()">Create user</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .hint {
        margin: 0 0 12px;
        color: rgba(0, 0, 0, 0.6);
        font-size: 13px;
      }
      mat-form-field {
        width: 100%;
      }
    `,
  ],
})
export class AddUserDialog {
  private readonly dialogRef = inject(
    MatDialogRef<AddUserDialog, AddUserDialogResult>,
  );
  protected readonly data: AddUserDialogData = inject(MAT_DIALOG_DATA);

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly hidePassword = signal(true);

  protected username = '';
  protected displayName = '';
  protected email = '';
  protected password = '';
  protected workflowRole = '';

  constructor() {
    this.workflowRole = this.data.roles[0] ?? '';
  }

  protected get isValid(): boolean {
    return (
      this.username.trim().length > 0 &&
      this.password.length >= this.minLength &&
      this.workflowRole.length > 0
    );
  }

  protected togglePassword(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  protected save(): void {
    if (!this.isValid) {
      return;
    }
    this.dialogRef.close({
      username: this.username.trim(),
      displayName: this.displayName.trim(),
      email: this.email.trim(),
      password: this.password,
      workflowRole: this.workflowRole,
    });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}

// ---------- Add role ----------

export interface AddRoleDialogData {
  username: string;
  roles: string[];
}

export interface AddRoleDialogResult {
  workflowRole: string;
}

@Component({
  selector: 'app-add-role-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatSelectModule,
    MatOptionModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Add role</h2>
    <mat-dialog-content>
      <p class="hint">Roles for <strong>{{ data.username }}</strong>.</p>
      <mat-form-field appearance="outline">
        <mat-label>Workflow role</mat-label>
        <mat-select name="workflowRole" [(ngModel)]="workflowRole" required>
          @for (role of data.roles; track role) {
            <mat-option [value]="role">{{ role }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!workflowRole" (click)="save()">Add role</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .hint {
        margin: 0 0 12px;
        color: rgba(0, 0, 0, 0.6);
        font-size: 13px;
      }
      mat-form-field {
        width: 100%;
      }
    `,
  ],
})
export class AddRoleDialog {
  private readonly dialogRef = inject(
    MatDialogRef<AddRoleDialog, AddRoleDialogResult>,
  );
  protected readonly data: AddRoleDialogData = inject(MAT_DIALOG_DATA);

  protected workflowRole = '';

  constructor() {
    this.workflowRole = this.data.roles[0] ?? '';
  }

  protected save(): void {
    if (!this.workflowRole) {
      return;
    }
    this.dialogRef.close({ workflowRole: this.workflowRole });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}

// ---------- Edit profile ----------

export interface EditUserDialogData {
  username: string;
  displayName: string;
  email: string;
}

export interface EditUserDialogResult {
  displayName: string;
  email: string;
}

@Component({
  selector: 'app-edit-user-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>Edit user</h2>
    <mat-dialog-content>
      <p class="hint">
        The display name and email of <strong>{{ data.username }}</strong>. The
        change applies to every role this user holds.
      </p>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Display name</mat-label>
          <input matInput name="displayName" [(ngModel)]="displayName" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Email</mat-label>
          <input matInput name="email" [(ngModel)]="email" type="email" />
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!hasChange" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .hint {
        margin: 0 0 12px;
        color: rgba(0, 0, 0, 0.6);
        font-size: 13px;
      }
      mat-form-field {
        width: 100%;
      }
    `,
  ],
})
export class EditUserDialog {
  private readonly dialogRef = inject(
    MatDialogRef<EditUserDialog, EditUserDialogResult>,
  );
  protected readonly data: EditUserDialogData = inject(MAT_DIALOG_DATA);

  protected displayName: string;
  protected email: string;

  constructor() {
    this.displayName = this.data.displayName ?? '';
    this.email = this.data.email ?? '';
  }

  protected get hasChange(): boolean {
    return (
      this.displayName.trim() !== (this.data.displayName ?? '') ||
      this.email.trim() !== (this.data.email ?? '')
    );
  }

  protected save(): void {
    this.dialogRef.close({
      displayName: this.displayName.trim(),
      email: this.email.trim(),
    });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}

// ---------- Reset password ----------

export interface ResetPasswordDialogData {
  username: string;
}

export interface ResetPasswordDialogResult {
  newPassword: string;
}

@Component({
  selector: 'app-reset-user-password-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  template: `
    <h2 mat-dialog-title>Reset password</h2>
    <mat-dialog-content>
      <p class="hint">
        Sets a new password for <strong>{{ data.username }}</strong>. They will
        need to sign in again for it to take effect.
      </p>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>New password</mat-label>
          <input matInput name="newPassword" [(ngModel)]="newPassword" required
                 [type]="hidePassword() ? 'password' : 'text'"
                 [minlength]="minLength" autocomplete="new-password" />
          <button mat-icon-button matSuffix type="button" (click)="togglePassword()"
                  [matTooltip]="hidePassword() ? 'Show password' : 'Hide password'">
            <mat-icon>{{ hidePassword() ? 'visibility' : 'visibility_off' }}</mat-icon>
          </button>
          <mat-hint>At least {{ minLength }} characters.</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Confirm password</mat-label>
          <input matInput name="confirmPassword" [(ngModel)]="confirmPassword" required
                 [type]="hidePassword() ? 'password' : 'text'"
                 autocomplete="new-password" />
        </mat-form-field>
      </form>
      @if (mismatch()) {
        <p class="error">The two passwords do not match.</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!isValid" (click)="save()">Reset password</button>
    </mat-dialog-actions>
  `,
  styles: [
    `
      .hint {
        margin: 0 0 12px;
        color: rgba(0, 0, 0, 0.6);
        font-size: 13px;
      }
      .error {
        margin: 0;
        color: #b3261e;
        font-size: 13px;
      }
      mat-form-field {
        width: 100%;
      }
    `,
  ],
})
export class ResetUserPasswordDialog {
  private readonly dialogRef = inject(
    MatDialogRef<ResetUserPasswordDialog, ResetPasswordDialogResult>,
  );
  protected readonly data: ResetPasswordDialogData = inject(MAT_DIALOG_DATA);

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly hidePassword = signal(true);

  protected newPassword = '';
  protected confirmPassword = '';

  protected mismatch(): boolean {
    return (
      this.confirmPassword.length > 0 && this.newPassword !== this.confirmPassword
    );
  }

  protected get isValid(): boolean {
    return (
      this.newPassword.length >= this.minLength &&
      this.newPassword === this.confirmPassword
    );
  }

  protected togglePassword(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  protected save(): void {
    if (!this.isValid) {
      return;
    }
    this.dialogRef.close({ newPassword: this.newPassword });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}

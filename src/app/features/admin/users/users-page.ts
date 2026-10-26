import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';

import { PageHeader } from '../../../shared/components/page-header/page-header';
import { AuthService } from '../../../core/services/auth.service';
import { UserManagementService } from '../../../core/services/user-management.service';
import {
  ManagedUser,
  UserRoleRow,
  availableRoles,
  foldUsers,
  matchesSearch,
  roleOptions,
} from '../../../core/models/user-management.model';
import {
  AddRoleDialog,
  AddRoleDialogResult,
  AddUserDialog,
  AddUserDialogResult,
  EditUserDialog,
  EditUserDialogResult,
  ResetPasswordDialogResult,
  ResetUserPasswordDialog,
} from './user-dialogs';

/**
 * Administration of the platform users.
 *
 * The backend stores one row per (username, role) pair and serves that flat
 * list; this page folds it into users. The server is the authority on who may
 * do what - the route and the button states here are only the other half of
 * that guard.
 */
@Component({
  selector: 'app-users-page',
  imports: [
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatTableModule,
    MatTooltipModule,
    PageHeader,
  ],
  templateUrl: './users-page.html',
  styleUrls: ['./users-page.scss'],
})
export class UsersPage implements OnInit {
  private readonly service = inject(UserManagementService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly rows = signal<UserRoleRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly search = signal('');

  /** Every user, folded from the role rows. */
  protected readonly users = computed(() => foldUsers(this.rows()));

  /** The users the search term matches. */
  protected readonly filteredUsers = computed(() =>
    this.users().filter((user) => matchesSearch(user, this.search())),
  );

  /** The roles to offer: the shipped ones plus any that are actually in use. */
  protected readonly allRoles = computed(() => roleOptions(this.rows()));

  protected readonly columns = [
    'displayName',
    'username',
    'email',
    'roles',
    'status',
    'actions',
  ];

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const rows = await firstValueFrom(this.service.listRows());
      this.rows.set(rows);
    } catch (err) {
      this.rows.set([]);
      this.error.set(this.describeError(err, 'Could not load the user list.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async openAddUser(): Promise<void> {
    const ref = this.dialog.open<
      AddUserDialog,
      { roles: string[] },
      AddUserDialogResult
    >(AddUserDialog, {
      width: '440px',
      data: { roles: this.allRoles() },
    });

    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }

    try {
      await firstValueFrom(
        this.service.assignRole({
          username: result.username,
          workflowRole: result.workflowRole,
          displayName: result.displayName,
          email: result.email,
          password: result.password,
        }),
      );
      this.snackBar.open(
        `Created "${result.username}" with the ${result.workflowRole} role.`,
        'Close',
        { duration: 4000 },
      );
      await this.load();
    } catch (err) {
      this.snackBar.open(
        this.describeError(err, 'Could not create the user.'),
        'Close',
        { duration: 6000 },
      );
    }
  }

  protected async openAddRole(user: ManagedUser): Promise<void> {
    const roles = availableRoles(user, this.allRoles());
    if (roles.length === 0) {
      this.snackBar.open(
        `"${user.username}" already holds every role the platform knows.`,
        'Close',
        { duration: 4000 },
      );
      return;
    }

    const ref = this.dialog.open<
      AddRoleDialog,
      { username: string; roles: string[] },
      AddRoleDialogResult
    >(AddRoleDialog, { width: '380px', data: { username: user.username, roles } });

    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }

    try {
      await firstValueFrom(
        this.service.assignRole({
          username: user.username,
          workflowRole: result.workflowRole,
        }),
      );
      this.snackBar.open(
        `Added ${result.workflowRole} to "${user.username}".`,
        'Close',
        { duration: 4000 },
      );
      await this.load();
    } catch (err) {
      this.snackBar.open(
        this.describeError(err, 'Could not add the role.'),
        'Close',
        { duration: 6000 },
      );
    }
  }

  protected async openEdit(user: ManagedUser): Promise<void> {
    const ref = this.dialog.open<
      EditUserDialog,
      { username: string; displayName: string; email: string },
      EditUserDialogResult
    >(EditUserDialog, {
      width: '440px',
      data: {
        username: user.username,
        displayName: user.displayName,
        email: user.email,
      },
    });

    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }

    try {
      await firstValueFrom(
        this.service.updateProfile(user.username, {
          displayName: result.displayName,
          email: result.email,
        }),
      );
      this.snackBar.open(
        `Updated "${user.username}".`,
        'Close',
        { duration: 4000 },
      );
      await this.load();
    } catch (err) {
      this.snackBar.open(
        this.describeError(err, 'Could not update the user.'),
        'Close',
        { duration: 6000 },
      );
    }
  }

  protected async openResetPassword(user: ManagedUser): Promise<void> {
    const ref = this.dialog.open<
      ResetUserPasswordDialog,
      { username: string },
      ResetPasswordDialogResult
    >(ResetUserPasswordDialog, {
      width: '420px',
      data: { username: user.username },
    });

    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }

    try {
      const response = await firstValueFrom(
        this.service.resetPassword(user.username, result.newPassword),
      );
      this.snackBar.open(
        response.success
          ? `Password reset for "${user.username}".`
          : response.message,
        'Close',
        { duration: 4000 },
      );
    } catch (err) {
      this.snackBar.open(
        this.describeError(err, 'Could not reset the password.'),
        'Close',
        { duration: 6000 },
      );
    }
  }

  protected async removeRole(user: ManagedUser, role: string): Promise<void> {
    const confirmed = window.confirm(
      `Remove the ${role} role from "${user.username}"?`,
    );
    if (!confirmed) {
      return;
    }

    try {
      await firstValueFrom(this.service.removeRole(user.username, role));
      this.snackBar.open(
        `Removed ${role} from "${user.username}".`,
        'Close',
        { duration: 4000 },
      );
      await this.load();
    } catch (err) {
      this.snackBar.open(
        this.describeError(err, 'Could not remove the role.'),
        'Close',
        { duration: 6000 },
      );
    }
  }

  /**
   * A user must keep at least one role, otherwise they can never sign in.
   * The last SUPER_ADMIN must also stay, so an administrator cannot lock the
   * platform out of its own user administration.
   */
  protected canRemoveRole(user: ManagedUser, role: string): boolean {
    if (user.roles.length <= 1) {
      return false;
    }
    if (role === 'SUPER_ADMIN' && this.isCurrentUser(user.username)) {
      return false;
    }
    return true;
  }

  protected removeRoleTooltip(user: ManagedUser, role: string): string {
    if (user.roles.length <= 1) {
      return 'A user must keep at least one role';
    }
    if (role === 'SUPER_ADMIN' && this.isCurrentUser(user.username)) {
      return 'You cannot remove your own administrator role';
    }
    return `Remove the ${role} role`;
  }

  protected isCurrentUser(username: string): boolean {
    const current = this.auth.currentUser()?.username;
    return !!current && current.toLowerCase() === username.toLowerCase();
  }

  protected trackByUsername(_index: number, user: ManagedUser): string {
    return user.username;
  }

  /**
   * The backend reports its own reasons as `message`; a 403 from the
   * security layer has no such body, so it gets a sentence of its own.
   */
  private describeError(err: unknown, fallback: string): string {
    const response = err as { status?: number; error?: { message?: string } };
    if (response?.status === 403) {
      return 'Only an administrator can manage users.';
    }
    return response?.error?.message?.trim() || fallback;
  }
}

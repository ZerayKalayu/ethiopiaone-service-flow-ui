import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AssignRoleRequest,
  UpdateProfileRequest,
  UserRoleRow,
} from '../models/user-management.model';

/**
 * The admin side of `user_workflow_roles`.
 *
 * Every endpoint here is SUPER_ADMIN only on the server. The UI's own role
 * check is the other half of that, never the whole of it.
 */
@Injectable({ providedIn: 'root' })
export class UserManagementService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/workflows/roles`;

  /** All role rows. The backend applies no ordering, so the UI sorts. */
  listRows(): Observable<UserRoleRow[]> {
    return this.http.get<UserRoleRow[]>(this.base);
  }

  /** The role rows of one user. The lookup is case-insensitive server-side. */
  listRowsFor(username: string): Observable<UserRoleRow[]> {
    return this.http.get<UserRoleRow[]>(this.base, { params: { username } });
  }

  /**
   * Assigns a role to a user, creating the user when the username is new.
   * A password is required in that case and optional otherwise.
   */
  assignRole(request: AssignRoleRequest): Observable<UserRoleRow> {
    return this.http.post<UserRoleRow>(this.base, request);
  }

  /** Updates the display name and email of every role row of a user. */
  updateProfile(
    username: string,
    request: UpdateProfileRequest,
  ): Observable<UserRoleRow[]> {
    return this.http.put<UserRoleRow[]>(
      `${this.base}/${encodeURIComponent(username)}`,
      request,
    );
  }

  /** Revokes one role from a user. */
  removeRole(username: string, workflowRole: string): Observable<void> {
    return this.http.delete<void>(this.base, {
      params: { username, workflowRole },
    });
  }

  /** Sets a new password for a user without asking for the old one. */
  resetPassword(
    username: string,
    newPassword: string,
  ): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${environment.apiUrl}/auth/reset-password`,
      { username, newPassword },
    );
  }
}

/**
 * Administration of the users that hold workflow roles.
 *
 * The backend stores one row per (username, role) pair and exposes that flat
 * list. The admin UI works in users rather than rows, so the folding of rows
 * into users lives here as a pure function - it is the one piece of logic
 * worth testing on its own.
 */

/** One row of `user_workflow_roles`, as `GET /api/v1/workflows/roles` returns it. */
export interface UserRoleRow {
  id: string;
  username: string;
  workflowRole: string;
  displayName: string | null;
  email: string | null;
  active: boolean;
}

/** A user, folded from their role rows. */
export interface ManagedUser {
  username: string;
  displayName: string;
  email: string;
  roles: string[];
  active: boolean;
}

export interface AssignRoleRequest {
  username: string;
  workflowRole: string;
  displayName?: string | null;
  email?: string | null;
  password?: string | null;
}

export interface UpdateProfileRequest {
  displayName?: string | null;
  email?: string | null;
}

/**
 * The workflow roles the platform ships with. The backend keeps the role name
 * as free text, so the picker also offers any other role that is actually in
 * use - see {@link roleOptions}.
 */
export const KNOWN_WORKFLOW_ROLES = [
  'RECEPTIONIST',
  'REVIEWER',
  'PAYMENT_OFFICER',
  'SUPERVISOR',
  'SUPER_ADMIN',
  'CITIZEN',
] as const;

/** A role that decides whether a user may act on a task. */
export const OFFICER_ROLES = [
  'RECEPTIONIST',
  'REVIEWER',
  'PAYMENT_OFFICER',
  'SUPERVISOR',
] as const;

/**
 * Folds the flat role rows into one entry per user, sorted by username.
 *
 * The backend applies no ordering to the row list, so the sort is what makes
 * the table stable between reloads.
 */
export function foldUsers(rows: UserRoleRow[]): ManagedUser[] {
  const byUsername = new Map<string, ManagedUser>();

  for (const row of rows) {
    const key = row.username.toLowerCase();
    let user = byUsername.get(key);
    if (!user) {
      user = {
        username: row.username,
        displayName: row.displayName ?? '',
        email: row.email ?? '',
        roles: [],
        active: row.active,
      };
      byUsername.set(key, user);
    }
    if (!user.roles.includes(row.workflowRole)) {
      user.roles.push(row.workflowRole);
    }
    // Every row of a user carries the same identity, but they are set
    // independently - take the first non-blank one rather than the last.
    if (!user.displayName && row.displayName) {
      user.displayName = row.displayName;
    }
    if (!user.email && row.email) {
      user.email = row.email;
    }
    user.active = user.active && row.active;
  }

  for (const user of byUsername.values()) {
    user.roles.sort((a, b) => a.localeCompare(b));
  }

  return [...byUsername.values()].sort((a, b) =>
    a.username.localeCompare(b.username),
  );
}

/**
 * The roles to offer in the picker: the roles the platform ships with, plus
 * any role that is actually in use, so a role added outside this list is
 * still assignable.
 */
export function roleOptions(rows: UserRoleRow[]): string[] {
  const inUse = new Set(rows.map((r) => r.workflowRole));
  const all = new Set<string>([...KNOWN_WORKFLOW_ROLES, ...inUse]);
  return [...all].sort((a, b) => a.localeCompare(b));
}

/** The roles a user does not hold yet. */
export function availableRoles(user: ManagedUser, allRoles: string[]): string[] {
  return allRoles.filter((role) => !user.roles.includes(role));
}

/** Whether a free-text search matches a user. */
export function matchesSearch(user: ManagedUser, term: string): boolean {
  const needle = term.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return (
    user.username.toLowerCase().includes(needle) ||
    user.displayName.toLowerCase().includes(needle) ||
    user.email.toLowerCase().includes(needle) ||
    user.roles.some((role) => role.toLowerCase().includes(needle))
  );
}

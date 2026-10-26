import {
  availableRoles,
  foldUsers,
  matchesSearch,
  roleOptions,
  type UserRoleRow,
} from '../../core/models/user-management.model';

/**
 * The admin user screen folds the backend's flat role rows into users. That
 * folding is the one piece of logic worth pinning down: the backend applies
 * no ordering, the rows of one user repeat the identity, and the role list has
 * to come out stable.
 */

const row = (over: Partial<UserRoleRow> = {}): UserRoleRow => ({
  id: over.username ?? 'row',
  username: 'admin',
  workflowRole: 'SUPER_ADMIN',
  displayName: 'Administrator',
  email: 'admin@ethiopiaone.gov.et',
  active: true,
  ...over,
});

describe('foldUsers', () => {
  it('folds the role rows of one user into a single entry', () => {
    const users = foldUsers([
      row({ id: '1', workflowRole: 'RECEPTIONIST' }),
      row({ id: '2', workflowRole: 'REVIEWER' }),
      row({ id: '3', workflowRole: 'SUPER_ADMIN' }),
    ]);

    expect(users).toHaveLength(1);
    expect(users[0].username).toBe('admin');
    expect(users[0].roles).toEqual(['RECEPTIONIST', 'REVIEWER', 'SUPER_ADMIN']);
    expect(users[0].displayName).toBe('Administrator');
  });

  it('sorts the users by username, because the backend does not', () => {
    const users = foldUsers([
      row({ id: '1', username: 'reviewer' }),
      row({ id: '2', username: 'admin' }),
      row({ id: '3', username: 'citizen' }),
    ]);

    expect(users.map((u) => u.username)).toEqual(['admin', 'citizen', 'reviewer']);
  });

  it('takes the first non-blank identity, not the last', () => {
    const users = foldUsers([
      row({ id: '1', displayName: 'Administrator', email: 'admin@example.gov.et' }),
      row({ id: '2', displayName: null, email: null }),
    ]);

    expect(users[0].displayName).toBe('Administrator');
    expect(users[0].email).toBe('admin@example.gov.et');
  });

  it('treats a user as inactive when any of their rows is', () => {
    const users = foldUsers([
      row({ id: '1', active: true }),
      row({ id: '2', active: false }),
    ]);

    expect(users[0].active).toBe(false);
  });

  it('does not repeat a role', () => {
    const users = foldUsers([
      row({ id: '1', workflowRole: 'REVIEWER' }),
      row({ id: '2', workflowRole: 'REVIEWER' }),
    ]);

    expect(users[0].roles).toEqual(['REVIEWER']);
  });
});

describe('roleOptions', () => {
  it('offers the shipped roles', () => {
    expect(roleOptions([])).toEqual([
      'CITIZEN',
      'PAYMENT_OFFICER',
      'RECEPTIONIST',
      'REVIEWER',
      'SUPER_ADMIN',
      'SUPERVISOR',
    ]);
  });

  it('also offers a role that is in use but not shipped', () => {
    const options = roleOptions([row({ workflowRole: 'AUDITOR' })]);

    expect(options).toContain('AUDITOR');
    expect(options).toContain('SUPER_ADMIN');
  });
});

describe('availableRoles', () => {
  it('leaves out the roles the user already holds', () => {
    const [user] = foldUsers([row({ workflowRole: 'REVIEWER' })]);

    expect(availableRoles(user, ['REVIEWER', 'SUPER_ADMIN'])).toEqual(['SUPER_ADMIN']);
  });
});

describe('matchesSearch', () => {
  const [user] = foldUsers([
    row({ username: 'admin', displayName: 'Administrator', workflowRole: 'SUPER_ADMIN' }),
  ]);

  it('matches an empty term', () => {
    expect(matchesSearch(user, '')).toBe(true);
  });

  it('matches on the username, the display name, the email and a role', () => {
    expect(matchesSearch(user, 'admin')).toBe(true);
    expect(matchesSearch(user, 'Administr')).toBe(true);
    expect(matchesSearch(user, 'ethiopiaone.gov.et')).toBe(true);
    expect(matchesSearch(user, 'super_admin')).toBe(true);
  });

  it('does not match something else', () => {
    expect(matchesSearch(user, 'reviewer')).toBe(false);
  });
});

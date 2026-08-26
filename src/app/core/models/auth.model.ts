export type UserRole = 'SUPER_ADMIN' | 'AGENCY_OFFICER' | 'CITIZEN';

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
  workflowRoles: string[];
  avatar?: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from './core/services/auth.service';
import { UserRole } from './core/models/auth.model';
import { ChangePasswordDialog } from './features/auth/change-password-dialog/change-password-dialog';
import { Logo } from './shared/components/logo/logo';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles: UserRole[];
}

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatDividerModule,
    MatDialogModule,
    MatSnackBarModule,
    Logo,
  ],
  templateUrl: './app.html',
  styleUrls: ['./app.scss'],
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly brand = 'EthiopiaOne ServiceFlow';

  protected readonly allNavItems: NavItem[] = [
    { label: 'Home', route: '/', icon: 'home', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    { label: 'Apply for Service', route: '/apply', icon: 'how_to_reg', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    { label: 'My Tasks', route: '/tasks', icon: 'assignment', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    { label: 'Tasklist', route: '/tasklist', icon: 'fact_check', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    { label: 'Applications', route: '/applications', icon: 'description', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    { label: 'Service Catalog', route: '/service-catalog', icon: 'storefront', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    { label: 'Processes', route: '/processes', icon: 'account_tree', roles: ['SUPER_ADMIN'] },
    { label: 'Operate', route: '/custom-workflow', icon: 'bolt', roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    { label: 'Reset Password', route: '/admin/reset-password', icon: 'lock_reset', roles: ['SUPER_ADMIN'] },
  ];

  get navItems(): NavItem[] {
    const role = this.auth.userRole();
    if (!role) return [];
    return this.allNavItems.filter((item) => item.roles.includes(role));
  }

  get roleLabel(): string {
    const role = this.auth.userRole();
    switch (role) {
      case 'SUPER_ADMIN': return 'Administrator';
      case 'AGENCY_OFFICER': return 'Agency Officer';
      case 'CITIZEN': return 'Citizen';
      default: return '';
    }
  }

  get roleBadgeClass(): string {
    const role = this.auth.userRole();
    switch (role) {
      case 'SUPER_ADMIN': return 'role-badge--admin';
      case 'AGENCY_OFFICER': return 'role-badge--officer';
      case 'CITIZEN': return 'role-badge--citizen';
      default: return '';
    }
  }

  openChangePassword(): void {
    const dialogRef = this.dialog.open(ChangePasswordDialog, {
      width: '420px',
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        this.snackBar.open('Password changed successfully.', 'Close', { duration: 3000 });
      }
    });
  }
}

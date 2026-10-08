import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Logo } from '../../../../shared/components/logo/logo';
import { AuthService } from '../../../../core/services/auth.service';

/**
 * Malam TaskList header: full-width bar with the "Malam TaskList" brand and the
 * Tasks | Processes tabs — a faithful twin of Camunda's Tasklist top navigation.
 */
@Component({
  selector: 'app-tasklist-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, Logo, MatIconModule, MatTooltipModule],
  template: `
    <header class="tasklist-header">
      <div class="tasklist-header__brand">
        <app-logo [size]="26" />
        <span class="tasklist-header__brand-name">Malam TaskList</span>
      </div>

      <nav class="tasklist-header__nav">
        <a
          routerLink="/tasklist"
          routerLinkActive="tasklist-header__tab--active"
          [routerLinkActiveOptions]="{ exact: true }"
          class="tasklist-header__tab"
        >
          Tasks
        </a>
        <a
          routerLink="/tasklist/processes"
          routerLinkActive="tasklist-header__tab--active"
          class="tasklist-header__tab"
        >
          Processes
        </a>
      </nav>

      <span class="tasklist-header__spacer"></span>

      <div
        class="tasklist-header__avatar"
        [matTooltip]="auth.userDisplayName()"
        aria-label="User account"
      >
        {{ auth.userInitials() }}
      </div>
    </header>
  `,
  styles: [
    `
      .tasklist-header {
        display: flex;
        align-items: stretch;
        gap: 20px;
        height: 56px;
        padding: 0 24px;
        background: #ffffff;
        border-bottom: 1px solid #d9dee7;

        &__brand {
          display: flex;
          align-items: center;
          gap: 10px;
          padding-right: 4px;
        }

        &__brand-name {
          font-size: 15px;
          font-weight: 700;
          color: #1f2937;
          white-space: nowrap;
        }

        &__nav {
          display: flex;
          align-items: stretch;
          gap: 2px;
          height: 100%;
        }

        &__tab {
          display: flex;
          align-items: center;
          padding: 0 16px;
          font-size: 14px;
          font-weight: 500;
          color: #55606e;
          text-decoration: none;
          border-bottom: 2px solid transparent;
          cursor: pointer;

          &:hover {
            color: #0f47af;
          }

          &--active {
            color: #0f47af;
            border-bottom-color: #0f47af;
          }
        }

        &__spacer {
          flex: 1;
        }

        &__avatar {
          width: 32px;
          height: 32px;
          margin: auto 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 11px;
          font-weight: 700;
          color: #fff;
          background: #0f47af;
          cursor: default;
        }
      }
    `,
  ],
})
export class TasklistHeaderComponent {
  protected readonly auth = inject(AuthService);
}
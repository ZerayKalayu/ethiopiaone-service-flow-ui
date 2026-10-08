import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Logo } from '../../../../shared/components/logo/logo';
import { AuthService } from '../../../../core/services/auth.service';

/**
 * Operate application header for the custom-workflow feature: full-width bar
 * with the "Malam Operate" brand, the Dashboard / Processes / Decisions tabs,
 * and the user avatar on the right — a faithful match for Camunda Operate's
 * top navigation (production-license badge and help icon intentionally dropped
 * for this deployment).
 */
@Component({
  selector: 'app-workflow-tabs',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, Logo, MatIconModule, MatButtonModule, MatTooltipModule],
  template: `
    <header class="operate-header">
      <div class="operate-header__brand">
        <app-logo [size]="26" />
        <span class="operate-header__brand-name">Malam Operate</span>
      </div>

      <nav class="operate-header__nav">
        <a
          routerLink="/custom-workflow/dashboard"
          routerLinkActive="operate-header__tab--active"
          class="operate-header__tab"
        >
          Dashboard
        </a>
        <a
          routerLink="/custom-workflow/processes"
          routerLinkActive="operate-header__tab--active"
          class="operate-header__tab"
        >
          Processes
        </a>
        <a
          routerLink="/custom-workflow/decisions"
          routerLinkActive="operate-header__tab--active"
          class="operate-header__tab"
        >
          Decisions
        </a>
      </nav>

      <span class="operate-header__spacer"></span>

      <div
        class="operate-header__avatar"
        [matTooltip]="auth.userDisplayName()"
        aria-label="User account"
      >
        {{ auth.userInitials() }}
      </div>
    </header>
  `,
  styles: [
    `
      .operate-header {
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
export class WorkflowTabsComponent {
  protected readonly auth = inject(AuthService);
}
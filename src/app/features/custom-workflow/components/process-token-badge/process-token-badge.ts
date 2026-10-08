import { Component, Input } from '@angular/core';

/**
 * ProcessTokenBadgeComponent
 * ------------------------------------------------
 * A green pill-shaped badge that indicates an active process instance (token)
 * attached to a BPMN task. Renders a small target/record icon (a circle with a
 * solid center dot) followed by the active-token count, mimicking Camunda
 * Operate's active-token indicator.
 *
 * Positioning: the host is absolutely positioned at the BOTTOM-LEFT edge of
 * the parent so the pill straddles the task box border — the parent must have
 * `position: relative`.
 *
 * When mounted imperatively into a bpmn-js overlay (host class
 * `token-badge--static`), the absolute positioning is neutralized and the
 * overlays API owns placement instead.
 *
 * Usage:
 * <app-process-token-badge [tokenCount]="activeTokens" [icon]="true" />
 */
@Component({
  selector: 'app-process-token-badge',
  imports: [],
  template: `
    <span class="token-badge" [class.token-badge--icon-only]="!showCount">
      @if (icon) {
        <svg
          class="token-badge__icon"
          viewBox="0 0 16 16"
          aria-hidden="true"
          focusable="false"
        >
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
          <circle cx="8" cy="8" r="2.5" fill="currentColor" />
        </svg>
      }
      @if (showCount) {
        <span class="token-badge__count">{{ tokenCount }}</span>
      }
    </span>
  `,
  styles: [
    `
      :host {
        --token-badge-offset-x: -10px;
        --token-badge-offset-y: -10px;
        --token-badge-bg: #28a745;

        /* Absolutely pinned to the bottom-left edge of the parent so it
           overlaps the task box border (Operate-style corner token). */
        position: absolute;
        bottom: var(--token-badge-offset-y);
        left: var(--token-badge-offset-x);
        z-index: 1;
        pointer-events: none;

        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-width: 20px;
        height: 20px;
        padding: 0 8px;
        border-radius: 999px;
        background: var(--token-badge-bg);
        color: #fff;
        font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      }

      /* Overlay-mounted: the bpmn-js overlays API already positions the host
         (bottom/left -10), so drop the component's own absolute offset —
         otherwise the two stack and the badge drifts twice as far out. */
      :host.token-badge--static {
        position: static;
        bottom: auto;
        left: auto;
      }

      .token-badge__icon {
        width: 12px;
        height: 12px;
        flex: 0 0 auto;
        display: block;
      }

      .token-badge__count {
        display: inline-block;
      }

      /* Squarish when the icon is hidden and only the count shows. */
      .token-badge--icon-only {
        min-width: 20px;
        padding: 0 6px;
        justify-content: center;
      }
    `,
  ],
})
export class ProcessTokenBadgeComponent {
  /** Number of active tokens parked on the task (usually 1). */
  @Input() tokenCount = 1;

  /** Toggle the target/record icon (default: shown). */
  @Input() icon = true;

  /** Hide the count when only the icon is wanted. */
  @Input() showCount = true;
}
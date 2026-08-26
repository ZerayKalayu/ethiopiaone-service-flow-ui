import { Component, input } from '@angular/core';

@Component({
  selector: 'app-logo',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- Ethiopian flag stripes -->
      <rect x="4" y="2" width="40" height="13.3" rx="3" fill="#009A44" />
      <rect x="4" y="15.3" width="40" height="13.4" fill="#FCDD09" />
      <rect x="4" y="28.7" width="40" height="13.3" rx="3" fill="#DA121A" />

      <!-- Blue circle -->
      <circle cx="24" cy="24" r="9.5" fill="#0F47AF" />

      <!-- White star -->
      <polygon
        points="24,15.8 26.2,21.3 32,21.3 27.3,24.8 29.1,30.3 24,26.8 18.9,30.3 20.7,24.8 16,21.3 21.8,21.3"
        fill="white"
      />

      <!-- Workflow nodes -->
      <circle cx="12" cy="10" r="3.2" fill="white" opacity="0.95" />
      <circle cx="24" cy="10" r="3.2" fill="white" opacity="0.95" />
      <circle cx="36" cy="10" r="3.2" fill="white" opacity="0.95" />

      <!-- Workflow arrows -->
      <line x1="15.2" y1="10" x2="20.8" y2="10" stroke="white" stroke-width="1.6" stroke-linecap="round" />
      <line x1="27.2" y1="10" x2="32.8" y2="10" stroke="white" stroke-width="1.6" stroke-linecap="round" />

      <!-- Arrow heads -->
      <polygon points="21.5,8 21.5,12 19.5,10" fill="white" />
      <polygon points="33.5,8 33.5,12 31.5,10" fill="white" />

      <!-- Workflow dots inside nodes -->
      <circle cx="12" cy="10" r="1.4" fill="#0F47AF" />
      <circle cx="24" cy="10" r="1.4" fill="#0F47AF" />
      <circle cx="36" cy="10" r="1.4" fill="#FCDD09" />
    </svg>
  `,
})
export class Logo {
  readonly size = input(32);
}

import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';

@Component({
  selector: 'app-application-submitted',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule, MatCardModule, MatIconModule, PageHeader],
  template: `
    <app-page-header
      class="submitted__header"
      title="Application Received"
      [subtitle]="serviceName"
      icon="check_circle"
    ></app-page-header>

    <div class="submitted">
      <mat-card class="submitted__card">
        <mat-card-content>
          <mat-icon class="submitted__icon" color="primary">check_circle</mat-icon>
          <h2>Application Received</h2>
          <p class="submitted__ref">
            Application number: <strong>{{ applicationNumber }}</strong>
          </p>
          <p class="submitted__status" *ngIf="applicationStatus">
            Status: <strong>{{ applicationStatus }}</strong>
          </p>
          <p class="submitted__service" *ngIf="serviceName">
            Service: <strong>{{ serviceName }}</strong>
          </p>
          <p class="submitted__msg" *ngIf="message">{{ message }}</p>
          <div class="submitted__actions">
            <a
              mat-raised-button
              color="primary"
              [routerLink]="['/applications', applicationNumber, 'status']"
            >
              <mat-icon>track_changes</mat-icon>
              Track Status
            </a>
            <a mat-stroked-button routerLink="/apply">
              <mat-icon>add</mat-icon>
              Apply for another service
            </a>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
    .submitted { display: flex; justify-content: center; padding: 2rem 1rem; }
    .submitted__header { margin-bottom: 8px; }
    .submitted__card { max-width: 560px; width: 100%; text-align: center; }
    .submitted__icon { font-size: 64px; width: 64px; height: 64px; }
    .submitted__ref, .submitted__status, .submitted__service { margin: 0.5rem 0; }
    .submitted__actions { display: flex; gap: 1rem; justify-content: center; margin-top: 1.5rem; flex-wrap: wrap; }
    `,
  ],
})
export class ApplicationSubmittedPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  applicationNumber = '';
  applicationStatus = '';
  serviceName = '';
  message = '';

  constructor() {
    const q = this.route.snapshot.queryParamMap;
    this.applicationNumber = q.get('applicationNumber') || '';
    this.applicationStatus = q.get('applicationStatus') || '';
    this.serviceName = q.get('serviceName') || '';
    this.message = q.get('message') || '';
    if (!this.applicationNumber) {
      this.router.navigate(['/apply']);
    }
  }
}

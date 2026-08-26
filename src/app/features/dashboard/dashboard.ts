import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';

import { DashboardService } from '../../core/services/dashboard.service';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';

interface Kpi {
  label: string;
  value: () => number;
  icon: string;
  tone: 'primary' | 'tertiary' | 'warning' | 'danger';
}

@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatListModule,
    MatDividerModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
})
export class DashboardPage implements OnInit {
  protected readonly dashboard = inject(DashboardService);

  protected readonly kpis: Kpi[] = [
    { label: 'Total applications', value: () => this.dashboard.total(), icon: 'inbox', tone: 'primary' },
    { label: 'Received', value: () => this.dashboard.receivedCount(), icon: 'mark_email_read', tone: 'primary' },
    { label: 'Under review', value: () => this.dashboard.underReviewCount(), icon: 'visibility', tone: 'warning' },
    { label: 'Approved', value: () => this.dashboard.approvedCount(), icon: 'check_circle', tone: 'tertiary' },
    { label: 'Rejected', value: () => this.dashboard.rejectedCount(), icon: 'cancel', tone: 'danger' },
  ];

  protected readonly maxStatusCount = computed(() =>
    Math.max(1, ...this.dashboard.statusDistribution().map((s) => s.count))
  );

  ngOnInit(): void {
    this.dashboard.load();
  }

  protected toneClass(tone: Kpi['tone']): string {
    return `kpi-card--${tone}`;
  }
}

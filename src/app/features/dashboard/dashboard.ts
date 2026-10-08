import { Component, computed, inject, OnInit } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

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
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
})
export class DashboardPage implements OnInit {
  protected readonly dashboard = inject(DashboardService);

  protected readonly applicationKpis: Kpi[] = [
    { label: 'Total applications', value: () => this.dashboard.total(), icon: 'inbox', tone: 'primary' },
    { label: 'Received', value: () => this.dashboard.receivedCount(), icon: 'mark_email_read', tone: 'primary' },
    { label: 'Under review', value: () => this.dashboard.underReviewCount(), icon: 'visibility', tone: 'warning' },
    { label: 'Approved', value: () => this.dashboard.approvedCount(), icon: 'check_circle', tone: 'tertiary' },
    { label: 'Rejected', value: () => this.dashboard.rejectedCount(), icon: 'cancel', tone: 'danger' },
  ];

  protected readonly workloadKpis: Kpi[] = [
    { label: 'Open tasks', value: () => this.dashboard.openTasks(), icon: 'inbox', tone: 'warning' },
    { label: 'Assigned tasks', value: () => this.dashboard.assignedTasks(), icon: 'assignment_ind', tone: 'primary' },
    { label: 'Completed tasks', value: () => this.dashboard.completedTasks(), icon: 'task_alt', tone: 'tertiary' },
    { label: 'Avg processing (days)', value: () => this.dashboard.avgProcessingDays() ?? 0, icon: 'schedule', tone: 'primary' },
  ];

  protected readonly maxStatusCount = computed(() =>
    Math.max(1, ...this.dashboard.statusDistribution().map((s) => s.count))
  );

  protected readonly maxServiceCount = computed(() =>
    Math.max(1, ...this.dashboard.applicationsByService().map((s) => s.count))
  );

  protected readonly maxTaskCount = computed(() =>
    Math.max(1, ...this.dashboard.tasksByRole().map((s) => s.count))
  );

  ngOnInit(): void {
    this.dashboard.load();
  }

  protected toneClass(tone: Kpi['tone']): string {
    return `kpi-card--${tone}`;
  }

  protected formatAvgDays(value: number | null): string {
    if (value === null || value === undefined) {
      return '—';
    }
    return `${value.toFixed(1)} d`;
  }

  protected barHeight(count: number): number {
    const max = Math.max(1, ...this.dashboard.applicationsByDay().map((p) => p.count));
    return (count / max) * 100;
  }

  protected oldestPointLabel(): string {
    const points = this.dashboard.applicationsByDay();
    return points.length ? points[0].date : '';
  }
}
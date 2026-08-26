import { computed, inject, Injectable, signal } from '@angular/core';

import { CitizenApplicationService } from './citizen-application.service';
import { CitizenApplicationSummary } from '../models/citizen-application.model';

export interface StatusStat {
  status: string;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly applicationService = inject(CitizenApplicationService);

  private readonly applications = signal<CitizenApplicationSummary[]>([]);
  private readonly totalElements = signal(0);
  private readonly loading = signal(false);
  private readonly error = signal('');

  readonly total = computed(() => this.totalElements());
  readonly isLoading = this.loading.asReadonly();
  readonly errorMessage = this.error.asReadonly();
  readonly recentApplications = computed(() =>
    [...this.applications()].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 6)
  );

  readonly statusDistribution = computed<StatusStat[]>(() => {
    const counts = new Map<string, number>();
    for (const application of this.applications()) {
      const status = application.applicationStatus;
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);
  });

  readonly receivedCount = computed(() => this.countOf('RECEIVED'));
  readonly underReviewCount = computed(() => this.countOf('UNDER_REVIEW'));
  readonly approvedCount = computed(() => this.countOf('APPROVED'));
  readonly rejectedCount = computed(() => this.countOf('REJECTED'));

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.applicationService.getApplications(0, 100).subscribe({
      next: (response) => {
        this.applications.set(response.content);
        this.totalElements.set(response.totalElements);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load the dashboard overview.');
        this.loading.set(false);
      },
    });
  }

  private countOf(status: string): number {
    return this.applications().filter((a) => a.applicationStatus === status).length;
  }
}

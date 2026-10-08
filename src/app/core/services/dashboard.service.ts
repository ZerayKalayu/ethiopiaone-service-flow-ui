import { computed, inject, Injectable, signal } from '@angular/core';

import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { DashboardSummaryResponse } from '../models/dashboard.model';

export interface StatusStat {
  status: string;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  private readonly summary = signal<DashboardSummaryResponse | null>(null);
  private readonly loading = signal(false);
  private readonly error = signal('');

  readonly isLoading = this.loading.asReadonly();
  readonly errorMessage = this.error.asReadonly();

  // ---- Application KPIs (server-side aggregates) ----
  readonly total = computed(() => this.summary()?.totalApplications ?? 0);
  readonly receivedCount = computed(() => this.summary()?.receivedApplications ?? 0);
  readonly underReviewCount = computed(() => this.summary()?.underReviewApplications ?? 0);
  readonly informationRequestedCount = computed(() => this.summary()?.informationRequestedApplications ?? 0);
  readonly approvedCount = computed(() => this.summary()?.approvedApplications ?? 0);
  readonly rejectedCount = computed(() => this.summary()?.rejectedApplications ?? 0);
  readonly completedCount = computed(() => this.summary()?.completedApplications ?? 0);

  // ---- Workload KPIs ----
  readonly openTasks = computed(() => this.summary()?.openTasks ?? 0);
  readonly assignedTasks = computed(() => this.summary()?.assignedTasks ?? 0);
  readonly completedTasks = computed(() => this.summary()?.completedTasks ?? 0);

  // ---- Distributions ----
  readonly statusDistribution = computed<StatusStat[]>(() =>
    (this.summary()?.applicationsByStatus ?? []).map((row) => ({ status: row.label, count: row.count }))
  );
  readonly applicationsByService = computed(() => this.summary()?.applicationsByService ?? []);
  readonly tasksByRole = computed(() => this.summary()?.tasksByRole ?? []);
  readonly applicationsByDay = computed(() => this.summary()?.applicationsByDay ?? []);

  // ---- Performance ----
  readonly avgProcessingDays = computed(() => this.summary()?.avgProcessingDays ?? null);

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<DashboardSummaryResponse>(`${environment.apiUrl}/dashboard/summary`).subscribe({
      next: (response) => {
        this.summary.set(response);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load the dashboard overview.');
        this.loading.set(false);
      },
    });
  }
}
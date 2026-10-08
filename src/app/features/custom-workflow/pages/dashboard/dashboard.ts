import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { CustomWfProcessSummary } from '../../../../core/models/custom-workflow.model';
import { WorkflowTabsComponent } from '../../components/workflow-tabs/workflow-tabs';

/**
 * Camunda Operate-style Dashboard for the custom engine. The running-instance
 * total is a link into the Processes tab; the Incident / Active tiles deep-link
 * with the matching filter applied.
 */
@Component({
  selector: 'app-custom-dashboard',
  imports: [MatIconModule, WorkflowTabsComponent],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
})
export class CustomDashboardPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly router = inject(Router);

  protected readonly summary = signal<CustomWfProcessSummary>({
    runningCount: 0,
    activeCount: 0,
    incidentCount: 0,
    suspendedCount: 0,
  });

  constructor() {
    this.loadSummary();
  }

  loadSummary(): void {
    this.service.getProcessSummary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: () => undefined,
    });
  }

  openProcesses(): void {
    this.router.navigate(['/custom-workflow/processes']);
  }

  openInstances(filter: 'incidents' | 'active'): void {
    this.router.navigate(['/custom-workflow/processes'], {
      queryParams: filter === 'incidents' ? { incidents: true } : { active: true },
    });
  }
}
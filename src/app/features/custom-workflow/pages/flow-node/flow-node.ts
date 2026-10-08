import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { CustomWfInstanceDetail, CustomWfToken } from '../../../../core/models/custom-workflow.model';
import { WorkflowTabsComponent } from '../../components/workflow-tabs/workflow-tabs';

/**
 * Operate-style Flow Node Metadata page for the custom engine: reached from the
 * "View" link of the flow-node Details popover (or a diagram click) at
 * `/custom-workflow/processes/:instanceKey/flow-node/:tokenId`. Shows the node's
 * execution metadata as JSON with a line-number gutter on the left, mirroring
 * Camunda Operate's flow-node-instance metadata view.
 */
@Component({
  selector: 'app-flow-node',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    WorkflowTabsComponent,
  ],
  templateUrl: './flow-node.html',
  styleUrls: ['./flow-node.scss'],
})
export class CustomFlowNodePage {
  private readonly service = inject(CustomWorkflowService);
  private readonly route = inject(ActivatedRoute);

  protected readonly instanceKey = this.route.snapshot.paramMap.get('instanceKey') ?? '';
  protected readonly tokenId = this.route.snapshot.paramMap.get('tokenId') ?? '';

  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly instance = signal<CustomWfInstanceDetail | null>(null);

  protected readonly token = computed<CustomWfToken | null>(
    () => this.instance()?.tokens.find((t) => String(t.id) === this.tokenId) ?? null
  );

  /** Display name: element name → task name → element id (matches the popover). */
  protected readonly nodeName = computed<string>(
    () => this.token()?.taskName || this.token()?.elementId || 'Unknown'
  );

  protected readonly metadataJson = computed<string>(() =>
    JSON.stringify(this.buildMetadata(), null, 2)
  );

  protected readonly jsonLines = computed<string[]>(() => this.metadataJson().split('\n'));

  constructor() {
    if (!this.instanceKey) {
      this.error.set('No instance key in the URL.');
      this.loading.set(false);
      return;
    }
    this.service.getInstance(this.instanceKey).subscribe({
      next: (detail) => {
        this.instance.set(detail);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load the process instance.');
        this.loading.set(false);
      },
    });
  }

  /** Kept in the same key shape as Camunda Operate's flow-node-instance metadata. */
  private buildMetadata(): Record<string, unknown> {
    const t = this.token() ?? null;
    const inst = this.instance();
    const incident = inst && t ? inst.incidentElementId === t.elementId : false;
    return {
      flowNodeType: t?.elementType ?? null,
      flowNodeId: t?.elementId ?? this.tokenId,
      flowNodeName: this.nodeName(),
      startDate: this.formatTimestamp(t?.arrivedAt),
      endDate: this.formatTimestamp(t?.completedAt ?? undefined),
      state: t?.state ?? null,
      eventId: this.instanceKey + '_' + this.tokenId,
      branchId: t?.branchId ?? null,
      jobDeadline: null,
      jobType: null,
      jobRetries: null,
      jobWorker: null,
      jobCustomHeaders: null,
      incidentErrorType: null,
      incidentErrorMessage: incident && inst ? inst.incidentMessage : null,
      flowNodeInstanceKey: this.tokenId,
    };
  }

  private formatTimestamp(iso?: string): string | null {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const p = (n: number) => String(n).padStart(2, '0');
    return (
      `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
      `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
    );
  }
}
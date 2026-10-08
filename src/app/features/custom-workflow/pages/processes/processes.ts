import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import {
  CustomWfFlowNodeOption,
  CustomWfInstanceRow,
  CustomWfInstanceStatus,
  CustomWfProcessRow,
} from '../../../../core/models/custom-workflow.model';
import { BpmnDiagramComponent } from '../../components/bpmn-diagram/bpmn-diagram';
import { OperateInstanceViewComponent } from '../../components/operate-instance-view/operate-instance-view';
import { WorkflowTabsComponent } from '../../components/workflow-tabs/workflow-tabs';

/** Operate "Running Instances" group: active, incident and suspended (mid-flow, with or without errors). */
const RUNNING_STATES: CustomWfInstanceStatus[] = ['ACTIVE', 'INCIDENT', 'SUSPENDED'];
/** Operate "Finished Instances" group: completed, canceled and terminated. */
const FINISHED_STATES: CustomWfInstanceStatus[] = ['COMPLETED', 'CANCELED', 'TERMINATED'];

/** Display labels for the Instance States filter checkboxes. */
const STATE_LABELS: Record<CustomWfInstanceStatus, string> = {
  ACTIVE: 'Active',
  INCIDENT: 'Incidents',
  SUSPENDED: 'Suspended',
  COMPLETED: 'Completed',
  CANCELED: 'Canceled',
  TERMINATED: 'Terminated',
};

interface StateFilterGroup {
  key: 'running' | 'finished';
  label: string;
  states: CustomWfInstanceStatus[];
}

/**
 * Camunda Operate-style Processes tab for the custom engine, laid out in three
 * lanes: a collapsible Filter panel (Process "Name" / Version / Flow Node plus
 * the nested Instance States checkboxes — Running Instances and Finished
 * Instances groups, each with per-state child checkboxes — and Reset), the
 * Process pane (BPMN diagram for the selected process — with an Operate-like
 * placeholder when none is selected — plus the Process Instances table with a
 * status dot, clickable key and Parent Process column), and a collapsible
 * Operations lane on the right for bulk actions on the selected instances. The
 * ?incidents=true / ?active=true query params (from the Dashboard tiles) seed
 * the Running Instances filter.
 */
@Component({
  selector: 'app-custom-processes',
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTableModule,
    MatTooltipModule,
    BpmnDiagramComponent,
    OperateInstanceViewComponent,
    WorkflowTabsComponent,
  ],
  templateUrl: './processes.html',
  styleUrls: ['./processes.scss'],
})
export class CustomProcessesPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  /** Deployed definitions, used to populate the Process selector + diagram. */
  protected readonly allProcesses = signal<CustomWfProcessRow[]>([]);
  protected readonly processKey = signal('');
  protected readonly selected = signal<CustomWfProcessRow | null>(null);
  protected readonly selectedXml = signal('');
  protected readonly loadingDiagram = signal(false);

  protected readonly version = signal<number | null>(null);
  protected readonly flowNode = signal('');
  protected readonly flowNodes = signal<CustomWfFlowNodeOption[]>([]);
  protected readonly runningStates = signal<CustomWfInstanceStatus[]>([...RUNNING_STATES]);
  protected readonly finishedStates = signal<CustomWfInstanceStatus[]>([]);
  protected readonly filterCollapsed = signal(true);

  protected readonly instances = signal<CustomWfInstanceRow[]>([]);
  protected readonly loading = signal(false);

  /**
   * When set, the deep-linked process instance (route
   * `/custom-workflow/processes/:instanceKey`) is shown Operate-style in the
   * centre pane instead of the process diagram + instances table.
   */
  protected readonly selectedInstanceKey = signal<string | null>(null);

  // Operations lane + row selection
  protected readonly operationsCollapsed = signal(true);
  protected readonly selectedKeys = signal<ReadonlySet<string>>(new Set());

  protected readonly columns = [
    'select',
    'processName',
    'status',
    'instanceKey',
    'definitionVersion',
    'startedAt',
    'endedAt',
    'parentInstanceKey',
  ];

  protected readonly processOptions = computed(() => {
    const seen = new Set<string>();
    const rows: CustomWfProcessRow[] = [];
    for (const p of this.allProcesses()) {
      if (!seen.has(p.processId)) {
        seen.add(p.processId);
        rows.push(p);
      }
    }
    return rows.sort((a, b) => a.processName.localeCompare(b.processName));
  });

  protected readonly versionOptions = computed(() => {
    const key = this.processKey();
    return this.allProcesses()
      .filter((p) => !key || p.processId === key)
      .map((p) => p.version)
      .sort((a, b) => b - a);
  });

  protected readonly selectedRows = computed(() =>
    this.instances().filter((r) => this.selectedKeys().has(r.instanceKey))
  );

  /** Filter groups rendered in the Filter panel; states are the Operate labels. */
  protected readonly stateGroups: StateFilterGroup[] = [
    { key: 'running', label: 'Running Instances', states: [...RUNNING_STATES] },
    { key: 'finished', label: 'Finished Instances', states: [...FINISHED_STATES] },
  ];

  protected readonly allSelected = computed(() => {
    const rows = this.instances();
    return rows.length > 0 && rows.every((r) => this.selectedKeys().has(r.instanceKey));
  });

  protected readonly canRetry = computed(() =>
    this.selectedRows().some((r) => r.status === 'INCIDENT')
  );
  protected readonly canSuspend = computed(() =>
    this.selectedRows().some((r) => r.status === 'ACTIVE')
  );
  protected readonly canResume = computed(() =>
    this.selectedRows().some((r) => r.status === 'SUSPENDED')
  );
  protected readonly canBulkCancel = computed(() =>
    this.selectedRows().some((r) => r.status === 'ACTIVE' || r.status === 'INCIDENT' || r.status === 'SUSPENDED')
  );

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.selectedInstanceKey.set(params.get('instanceKey'));
    });
    this.route.queryParamMap.subscribe((params) => {
      const incidents = params.get('incidents') === 'true';
      const active = params.get('active') === 'true';
      if (incidents || active) {
        this.runningStates.set([...RUNNING_STATES]);
        this.finishedStates.set([]);
      }
      this.applyFilters();
    });
    this.loadAllProcesses();
  }

  loadAllProcesses(): void {
    this.service.listProcesses().subscribe({
      next: (rows) => this.allProcesses.set(rows),
      error: () => undefined,
    });
  }

  onProcessChange(processId: string): void {
    this.closeInstanceIfOpen();
    this.processKey.set(processId);
    this.version.set(null);
    this.flowNode.set('');
    this.flowNodes.set([]);
    if (processId) {
      this.loadFlowNodes(processId);
      this.selectLatest(processId);
    } else {
      this.selected.set(null);
      this.selectedXml.set('');
    }
    this.applyFilters();
  }

  onVersionChange(v: number | null): void {
    this.closeInstanceIfOpen();
    this.version.set(v);
    this.applyFilters();
    const key = this.processKey();
    if (key) {
      const row = this.rowFor(key, v ?? undefined);
      if (row) {
        this.select(row);
      }
    }
  }

  onFlowNodeChange(node: string): void {
    this.closeInstanceIfOpen();
    this.flowNode.set(node);
    this.applyFilters();
  }

  // --- Instance States filter groups (parent toggles all children, supports tri-state) ---

  onGroupParentToggle(group: StateFilterGroup, checked: boolean): void {
    if (group.key === 'running') {
      this.runningStates.set(checked ? [...RUNNING_STATES] : []);
    } else {
      this.finishedStates.set(checked ? [...FINISHED_STATES] : []);
    }
    this.applyFilters();
  }

  onGroupChildToggle(group: StateFilterGroup, state: CustomWfInstanceStatus, checked: boolean): void {
    if (group.key === 'running') {
      const cur = this.runningStates();
      this.runningStates.set(
        checked ? (cur.includes(state) ? cur : [...cur, state]) : cur.filter((s) => s !== state)
      );
    } else {
      const cur = this.finishedStates();
      this.finishedStates.set(
        checked ? (cur.includes(state) ? cur : [...cur, state]) : cur.filter((s) => s !== state)
      );
    }
    this.applyFilters();
  }

  protected groupSelection(group: StateFilterGroup): CustomWfInstanceStatus[] {
    return group.key === 'running' ? this.runningStates() : this.finishedStates();
  }

  protected groupAll(group: StateFilterGroup): boolean {
    return group.states.every((s) => this.groupSelection(group).includes(s));
  }

  protected groupSome(group: StateFilterGroup): boolean {
    const sel = this.groupSelection(group);
    return sel.length > 0 && !this.groupAll(group);
  }

  protected stateLabel(state: CustomWfInstanceStatus): string {
    return STATE_LABELS[state] ?? state;
  }

  toggleFilter(): void {
    this.filterCollapsed.set(!this.filterCollapsed());
  }

  toggleOperations(): void {
    this.operationsCollapsed.set(!this.operationsCollapsed());
  }

  resetFilters(): void {
    this.closeInstanceIfOpen();
    this.processKey.set('');
    this.version.set(null);
    this.flowNode.set('');
    this.flowNodes.set([]);
    this.runningStates.set([...RUNNING_STATES]);
    this.finishedStates.set([]);
    this.selected.set(null);
    this.selectedXml.set('');
    this.applyFilters();
  }

  applyFilters(): void {
    this.selectedKeys.set(new Set());
    this.loading.set(true);
    const states: CustomWfInstanceStatus[] = [...this.runningStates(), ...this.finishedStates()];
    this.service
      .listInstances({
        definitionKey: this.processKey() || undefined,
        version: this.version() ?? undefined,
        state: states.length ? states : undefined,
        flowNode: this.flowNode() || undefined,
      })
      .subscribe({
        next: (rows) => {
          this.instances.set(rows);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.snackBar.open('Failed to load process instances.', 'Close', { duration: 3000 });
        },
      });
  }

  // --- Selection (Operations lane) ---

  isSelected(key: string): boolean {
    return this.selectedKeys().has(key);
  }

  onSelectionToggle(key: string, checked: boolean): void {
    const next = new Set(this.selectedKeys());
    if (checked) {
      next.add(key);
    } else {
      next.delete(key);
    }
    this.selectedKeys.set(next);
  }

  onSelectAllToggle(checked: boolean): void {
    const next = new Set<string>();
    if (checked) {
      this.instances().forEach((r) => next.add(r.instanceKey));
    }
    this.selectedKeys.set(next);
  }

  bulkRetry(): void {
    this.runBulk(
      'Retried',
      (r) => r.status === 'INCIDENT',
      (r) => this.service.resolveIncident(r.instanceKey)
    );
  }

  bulkSuspend(): void {
    this.runBulk(
      'Suspended',
      (r) => r.status === 'ACTIVE',
      (r) => this.service.suspendInstance(r.instanceKey)
    );
  }

  bulkResume(): void {
    this.runBulk(
      'Resumed',
      (r) => r.status === 'SUSPENDED',
      (r) => this.service.resumeInstance(r.instanceKey)
    );
  }

  bulkCancel(): void {
    this.runBulk(
      'Canceled',
      (r) => r.status === 'ACTIVE' || r.status === 'INCIDENT' || r.status === 'SUSPENDED',
      (r) => this.service.cancelInstance(r.instanceKey)
    );
  }

  // --- Row navigation / single operations ---

  /** Operate-style deep link: keep the Processes layout, show the instance in the centre pane. */
  open(instanceKey: string): void {
    void this.router.navigate(['/custom-workflow/processes', instanceKey], {
      queryParamsHandling: 'preserve',
    });
  }

  /** Return from the instance deep link to the process diagram + instances table. */
  closeInstance(): void {
    void this.router.navigate(['/custom-workflow/processes'], {
      queryParamsHandling: 'preserve',
    });
  }

  statusClass(status: CustomWfInstanceStatus): string {
    return 'status-dot--' + status.toLowerCase();
  }

  /** Changing the process/version/node filters leaves the instance deep link. */
  private closeInstanceIfOpen(): void {
    if (this.selectedInstanceKey()) {
      this.closeInstance();
    }
  }

  private runBulk(
    title: string,
    predicate: (row: CustomWfInstanceRow) => boolean,
    action: (row: CustomWfInstanceRow) => Observable<CustomWfInstanceRow>
  ): void {
    const targets = this.selectedRows().filter(predicate);
    if (!targets.length) {
      return;
    }
    let pending = targets.length;
    let failed = 0;
    for (const row of targets) {
      action(row).subscribe({
        next: () => {
          pending -= 1;
          if (pending === 0) {
            this.finishBulk(title, targets.length, failed);
          }
        },
        error: () => {
          failed += 1;
          pending -= 1;
          if (pending === 0) {
            this.finishBulk(title, targets.length, failed);
          }
        },
      });
    }
  }

  private finishBulk(title: string, total: number, failed: number): void {
    this.selectedKeys.set(new Set());
    if (failed === 0) {
      this.snackBar.open(`${title} ${total} instance(s).`, 'OK', { duration: 3000 });
    } else {
      this.snackBar.open(`${title} ${total - failed} of ${total} instance(s); ${failed} failed.`, 'Dismiss', { duration: 5000 });
    }
    this.applyFilters();
  }

  private loadFlowNodes(definitionKey: string): void {
    this.service.listFlowNodes(definitionKey).subscribe({
      next: (nodes) => this.flowNodes.set(nodes),
      error: () => this.flowNodes.set([]),
    });
  }

  private rowFor(processId: string, version?: number): CustomWfProcessRow | undefined {
    const rows = this.allProcesses().filter((p) => p.processId === processId);
    if (version != null) {
      return rows.find((p) => p.version === version);
    }
    return [...rows].sort((a, b) => b.version - a.version)[0];
  }

  private selectLatest(processId: string): void {
    const row = this.rowFor(processId);
    if (row) {
      this.select(row);
    }
  }

  private select(row: CustomWfProcessRow): void {
    this.selected.set(row);
    this.selectedXml.set('');
    this.loadingDiagram.set(true);
    this.service.getDefinitionXml(row.id).subscribe({
      next: (detail) => {
        this.selectedXml.set(detail.bpmnXml);
        this.loadingDiagram.set(false);
      },
      error: () => {
        this.loadingDiagram.set(false);
        this.snackBar.open('Could not load the BPMN diagram.', 'Close', { duration: 4000 });
      },
    });
  }
}
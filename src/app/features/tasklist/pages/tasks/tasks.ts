import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatExpansionModule } from '@angular/material/expansion';

import { AuthService } from '../../../../core/services/auth.service';
import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import {
  CustomWfFormDefinition,
  TasklistTaskRow,
} from '../../../../core/models/custom-workflow.model';
import { TasklistHeaderComponent } from '../../components/tasklist-header/tasklist-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { EthioFormComponent } from '../../../apply/ethio-form.component';
import type { ServiceFormSchema } from '../../../../core/models/service-catalog.model';

@Component({
  selector: 'app-tasklist-tasks',
  imports: [
    DatePipe,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatChipsModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatExpansionModule,
    TasklistHeaderComponent,
    StatusBadge,
    EthioFormComponent,
  ],
  templateUrl: './tasks.html',
  styleUrls: ['./tasks.scss'],
})
export class TasklistTasksPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly authService = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly tasks = signal<TasklistTaskRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly busy = signal<number | null>(null);
  protected readonly completeJson = signal('');
  protected readonly completeError = signal('');
  protected readonly variablesPlaceholder = '{ "approved": true }';

  protected readonly currentUser = computed(() => this.authService.currentUser()?.username ?? '');

  protected readonly selected = computed<TasklistTaskRow | null>(() => {
    const id = this.selectedId();
    return id === null ? null : this.tasks().find((t) => t.id === id) ?? null;
  });

  /** The bound form of the selected task, once loaded. */
  protected readonly form = signal<CustomWfFormDefinition | null>(null);
  protected readonly formLoading = signal(false);
  /**
   * Why a bound form could not be shown. Distinct from "no form bound": this is
   * a formId that does not resolve, which is a modelling mistake worth surfacing
   * rather than silently falling back to the raw variable box.
   */
  protected readonly formError = signal('');

  /**
   * Values collected from the rendered form, keyed by form field key. Merged
   * into the completion payload through the form's variableMapping.
   */
  protected readonly formValues = signal<Record<string, unknown>>({});

  constructor() {
    this.loadTasks();
  }

  loadTasks(): void {
    this.loading.set(true);
    this.service.listTasklistTasks().subscribe({
      next: (rows) => {
        this.tasks.set(rows);
        this.loading.set(false);
        const selected = this.selectedId();
        if (selected !== null && !rows.some((t) => t.id === selected)) {
          this.selectedId.set(null);
        }
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Failed to load tasks.', 'Close', { duration: 3000 });
      },
    });
  }

  select(id: number): void {
    this.selectedId.set(this.selectedId() === id ? null : id);
    this.completeError.set('');
    this.formValues.set({});
    this.loadForm();
  }

  /**
   * Loads the form bound to the selected task, if any.
   *
   * Resolution order: `formKey` first (the stable V45 reference — it always
   * lands on the currently PUBLISHED version), falling back to the snapshotted
   * `formId` for legacy bindings and as a safety net when a re-published form
   * retired the row the deploy captured.
   *
   * Guarded on the selected id so a slow response for a task the user has since
   * navigated away from is discarded rather than rendered against the wrong
   * selection - the same reason `renderToken` exists in EthioFormComponent.
   */
  private loadForm(): void {
    const task = this.selected();
    this.form.set(null);
    this.formError.set('');
    const formKey = task?.formKey?.trim();
    const formId = task?.formId?.trim();
    if (!task || (!formKey && !formId)) {
      return;
    }
    const forTask = task.id;

    const apply = (form: CustomWfFormDefinition): void => {
      if (this.selectedId() !== forTask) {
        return;
      }
      this.formLoading.set(false);
      // Only a published form can be served; a DRAFT/RETIRED id means the
      // deployment referenced the wrong version.
      if (form.status !== 'PUBLISHED') {
        this.formError.set(
          `Form ${form.title || formKey || formId} is ${form.status.toLowerCase()}, not published.`
        );
        return;
      }
      this.form.set(form);
    };
    const fail = (err: HttpErrorResponse, viaKey: boolean): void => {
      if (this.selectedId() !== forTask) {
        return;
      }
      this.formLoading.set(false);
      const ref = viaKey
        ? formId
          ? `${formKey} (${formId})`
          : (formKey ?? '')
        : (formId ?? '');
      this.formError.set(
        err.status === 404
          ? `This task is bound to form ${ref}, which does not exist.`
          : 'Could not load the bound form.'
      );
    };

    this.formLoading.set(true);
    if (formKey) {
      this.service.getFormByKey(formKey).subscribe({
        next: apply,
        error: (err: HttpErrorResponse) => {
          if (err.status === 404 && formId) {
            // Stale key (form retired without the task being redeployed) —
            // the id snapshot may still resolve to a published row.
            this.service.getForm(formId).subscribe({
              next: apply,
              error: (err2: HttpErrorResponse) => fail(err2, false),
            });
            return;
          }
          fail(err, true);
        },
      });
    } else {
      this.service.getForm(formId as string).subscribe({
        next: apply,
        error: (err: HttpErrorResponse) => fail(err, false),
      });
    }
  }

  /**
   * The schema handed to <ethio-form>, which accepts either the backend's flat
   * `fields` list or a native form-js document. The stored form is the latter,
   * and it is passed through untouched by the component's own translation.
   */
  protected formSchema(): ServiceFormSchema | { components?: unknown[] } | null {
    const schema = this.form()?.schema;
    return schema && typeof schema === 'object'
      ? (schema as ServiceFormSchema | { components?: unknown[] })
      : null;
  }

  /**
   * Converts collected form values into process variables using the form's
   * variableMapping, falling back to the field key when unmapped.
   *
   * Blank values are dropped rather than sent as empty strings: the engine's
   * gateways compare values (`docValid`, `approved`), and an empty string is a
   * value that silently fails such a comparison instead of leaving the variable
   * unset as intended.
   */
  private mappedVariables(): Record<string, unknown> {
    const values = this.formValues();
    const mapping = this.form()?.variableMapping ?? {};
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values)) {
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value === 'string' && value.trim() === '') {
        continue;
      }
      result[mapping[key] || key] = value;
    }
    return result;
  }

  protected onFormChanged(values: Record<string, unknown>): void {
    this.formValues.set(values);
  }

  /** True when the task has a form that failed to load, or is still loading. */
  protected showFormPanel(): boolean {
    const task = this.selected();
    return !!task && (!!task.formKey?.trim() || !!task.formId?.trim());
  }

  canClaim(task: TasklistTaskRow): boolean {
    if (task.state !== 'CREATED') return false;
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (!task.candidateGroups) return true;
    const groups = task.candidateGroups.split(',').map((g) => g.trim());
    return user.workflowRoles.some((r) => groups.includes(r));
  }

  canComplete(task: TasklistTaskRow | null): boolean {
    return task !== null && task.state === 'ASSIGNED' && task.assignee === this.currentUser();
  }

  claim(task: TasklistTaskRow): void {
    this.busy.set(task.id);
    this.service.claimTask(task.id, this.currentUser()).subscribe({
      next: () => {
        this.busy.set(null);
        this.snackBar.open('Task claimed.', 'Close', { duration: 2000 });
        this.loadTasks();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        this.snackBar.open(err.error?.error || 'Claim failed', 'Dismiss', { duration: 5000 });
        this.loadTasks();
      },
    });
  }

  completeVariables(): Record<string, unknown> | null {
    const text = this.completeJson().trim();
    if (!text) {
      return {};
    }
    try {
      const parsed = JSON.parse(text);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      return parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  complete(task: TasklistTaskRow): void {
    const typed = this.completeVariables();
    if (typed === null) {
      this.completeError.set('Invalid JSON — must be an object like { "key": "value" }.');
      return;
    }
    // Form values first, then the JSON box, so an explicit variable typed by
    // hand still wins over a form field of the same name.
    const variables = { ...this.mappedVariables(), ...typed };
    this.completeError.set('');
    this.busy.set(task.id);
    this.service.completeTask(task.id, variables).subscribe({
      next: (instance) => {
        this.busy.set(null);
        this.snackBar.open(
          `Task completed · instance now ${instance.status}`,
          'Close',
          { duration: 3000 }
        );
        this.completeJson.set('');
        this.selectedId.set(null);
        this.loadTasks();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        this.snackBar.open(err.error?.error || 'Complete failed', 'Dismiss', { duration: 5000 });
        this.loadTasks();
      },
    });
  }

  priorityLabel(priority: number): string {
    if (priority >= 76) return 'Critical';
    if (priority >= 51) return 'High';
    if (priority >= 26) return 'Medium';
    return 'Low';
  }

  priorityClass(priority: number): string {
    if (priority >= 76) return 'priority-chip--critical';
    if (priority >= 51) return 'priority-chip--high';
    if (priority >= 26) return 'priority-chip--medium';
    return 'priority-chip--low';
  }

  trackById(_: number, item: TasklistTaskRow): number {
    return item.id;
  }
}
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import {
  CustomWfFormDefinition,
  CustomWfTaskRow,
} from '../../../../core/models/custom-workflow.model';
import { EthioFormComponent } from '../../../apply/ethio-form.component';
import type { ServiceFormSchema } from '../../../../core/models/service-catalog.model';

export interface CustomTaskCompleteResult {
  variables: Record<string, unknown>;
}

/**
 * Completion dialog for a custom-engine user task.
 *
 * Renders the task's bound form (resolved by formKey first, falling back to
 * the snapshotted formId) plus a raw-JSON variables box, then hands the merged
 * payload back to the tasks page. Without this dialog the page completed tasks
 * with `{variables:{}}`, so a task whose action depends on a completion
 * variable (e.g. REVIEWER → docValid) advanced the engine but left the citizen
 * application stuck.
 */
@Component({
  selector: 'app-custom-task-complete-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    EthioFormComponent,
  ],
  templateUrl: './task-complete-dialog.html',
  styleUrls: ['./task-complete-dialog.scss'],
})
export class CustomTaskCompleteDialog implements OnDestroy {
  private readonly service = inject(CustomWorkflowService);
  private readonly dialogRef = inject(
    MatDialogRef<CustomTaskCompleteDialog, CustomTaskCompleteResult>
  );
  readonly task = inject<CustomWfTaskRow>(MAT_DIALOG_DATA);

  protected readonly form = signal<CustomWfFormDefinition | null>(null);
  protected readonly formLoading = signal(false);
  protected readonly formError = signal('');
  protected readonly formValues = signal<Record<string, unknown>>({});
  protected readonly completeJson = signal('');
  protected readonly completeError = signal('');
  protected readonly variablesPlaceholder = '{ "docValid": true }';

  protected readonly hasForm = !!this.task.formKey?.trim() || !!this.task.formId?.trim();

  private destroyed = false;

  constructor() {
    if (this.hasForm) {
      this.loadForm();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  /**
   * Loads the form bound to the task. Resolution order: `formKey` first (the
   * stable V45 reference — it always lands on the currently PUBLISHED version),
   * falling back to the snapshotted `formId` for legacy bindings and as a
   * safety net when a re-published form retired the row the deploy captured.
   */
  private loadForm(): void {
    const formKey = this.task.formKey?.trim();
    const formId = this.task.formId?.trim();
    this.form.set(null);
    this.formError.set('');
    if (!formKey && !formId) {
      return;
    }

    const apply = (form: CustomWfFormDefinition): void => {
      if (this.destroyed) return;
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
      if (this.destroyed) return;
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
   * unset as intended. `false` survives — booleans are gateway decisions.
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

  protected typedVariables(): Record<string, unknown> | null {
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

  confirm(): void {
    const typed = this.typedVariables();
    if (typed === null) {
      this.completeError.set('Invalid JSON — must be an object like { "key": "value" }.');
      return;
    }
    this.completeError.set('');
    // Form values first, then the JSON box, so an explicit variable typed by
    // hand still wins over a form field of the same name.
    this.dialogRef.close({ variables: { ...this.mappedVariables(), ...typed } });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

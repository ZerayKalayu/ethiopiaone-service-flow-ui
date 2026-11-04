import { Component, inject, input, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe, CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import { TaskService } from '../../../../core/services/task.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { WorkflowTaskDetail, TaskNote } from '../../../../core/models/task.model';
import { ApplicationDetailsResponse, UploadedDocument } from '../../../../core/models/citizen-application.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CompleteDialog } from './complete-dialog';
import { EthioFormComponent } from '../../../apply/ethio-form.component';
import { MultiFileUploadFieldComponent } from '../../../apply/multi-file-upload-field.component';
import type { FormJsFileField } from '../../../apply/ethio-form.component';
import type { FormField } from '../../../../core/models/service-catalog.model';

@Component({
  selector: 'app-task-detail',
  imports: [
    CommonModule,
    DatePipe,
    RouterLink,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatListModule,
    MatDividerModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
    PageHeader,
    StatusBadge,
    CompleteDialog,
    EthioFormComponent,
    MultiFileUploadFieldComponent,
  ],
  templateUrl: './task-detail.html',
  styleUrls: ['./task-detail.scss'],
})
export class TaskDetailPage implements OnInit, OnDestroy {
  private readonly taskService = inject(TaskService);
  private readonly authService = inject(AuthService);
  private readonly appService = inject(CitizenApplicationService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  readonly userTaskKey = input.required<string>();

  protected readonly task = signal<WorkflowTaskDetail | null>(null);
  protected readonly application = signal<ApplicationDetailsResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly claiming = signal(false);
  protected readonly completing = signal(false);
  protected readonly autoClaiming = signal(false);

  protected readonly followUpTasks = signal<WorkflowTaskDetail[]>([]);
  protected readonly polling = signal(false);
  protected readonly processCompleted = signal(false);
  protected readonly nextTask = signal<WorkflowTaskDetail | null>(null);

  protected readonly notes = signal<TaskNote[]>([]);
  protected readonly resubmitting = signal(false);

  protected readonly formValues = signal<Record<string, unknown>>({});
  protected readonly formErrors = signal<Record<string, string[]>>({});
  protected readonly formLoading = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly formJsFileFields = signal<FormField[]>([]);
  protected readonly fileUploads = signal<Record<string, { file: File | null; uploading: boolean; progress: number; uploadedRef?: { id: string; bucket: string; bucketName: string; objectName: string; downloadUrl: string; contentType: string } }>>({});
  protected readonly advancedJson = signal('{}');

  private get currentUser(): string {
    return this.authService.currentUser()?.username ?? '';
  }

  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;
  private readonly maxPolls = 15;

  protected readonly currentUserRole = computed(() => this.authService.currentUser()?.role ?? null);

  protected readonly hasRequiredRole = computed(() => {
    const t = this.task();
    if (!t) return false;
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (!t.requiredRole) return true;
    return user.workflowRoles.includes(t.requiredRole);
  });

  protected readonly isReadOnly = computed(() => {
    const t = this.task();
    if (!t || this.isTerminal()) return true;
    if (!this.hasRequiredRole()) return true;
    return t.assignee !== this.currentUser;
  });

  protected readonly showAdvanced = computed(() => {
    const user = this.authService.currentUser();
    return !!user && (user.role === 'SUPER_ADMIN' || user.workflowRoles.includes('ADMIN'));
  });

  protected readonly hasForm = computed(() => {
    const t = this.task();
    return !!t?.formKey?.trim() || !!t?.formSchema;
  });

  protected readonly submitButtonLabel = computed(() => {
    const t = this.task();
    return t?.submitLabel || 'Complete task';
  });

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.followUpTasks.set([]);
    this.processCompleted.set(false);
    this.nextTask.set(null);
    this.pollCount = 0;
    this.formErrors.set({});
    this.formError.set(null);

    const key = Number(this.userTaskKey());
    if (isNaN(key)) {
      this.error.set('Invalid task key.');
      this.loading.set(false);
      return;
    }

    this.taskService.getTask(key).subscribe({
      next: (task) => {
        this.task.set(task);
        this.formValues.set(task.variables ?? {});
        this.loading.set(false);
        this.loadApplication(task.businessKey);
        this.loadNotes(task.businessKey);
        if (task.state === 'CREATED') {
          this.autoClaim();
        }
      },
      error: () => {
        this.error.set('Failed to load task.');
        this.loading.set(false);
      },
    });
  }

  private loadNotes(applicationNumber: string): void {
    this.taskService.getNotes(applicationNumber).subscribe({
      next: (notes) => this.notes.set(notes),
      error: () => {},
    });
  }

  private loadApplication(applicationNumber: string): void {
    this.appService.getApplication(applicationNumber).subscribe({
      next: (app) => this.application.set(app),
      error: () => {},
    });
  }

  private autoClaim(): void {
    this.autoClaiming.set(true);
    const key = Number(this.userTaskKey());
    this.taskService.claimTask(key, { assignee: this.currentUser, changedBy: this.currentUser }).subscribe({
      next: (updated) => {
        this.task.set(updated);
        this.formValues.set(updated.variables ?? {});
        this.autoClaiming.set(false);
        this.snackBar.open('Task auto-claimed for you.', 'Close', { duration: 2000 });
      },
      error: () => {
        this.taskService.getTask(key).subscribe({
          next: (task) => {
            this.task.set(task);
            this.formValues.set(task.variables ?? {});
          },
          error: () => {},
        });
        this.autoClaiming.set(false);
      },
    });
  }

  claim(): void {
    this.claiming.set(true);
    const key = Number(this.userTaskKey());
    this.taskService.claimTask(key, { assignee: this.currentUser, changedBy: this.currentUser }).subscribe({
      next: (updated) => {
        this.task.set(updated);
        this.formValues.set(updated.variables ?? {});
        this.claiming.set(false);
        this.snackBar.open('Task claimed.', 'Close', { duration: 2000 });
      },
      error: () => {
        this.claiming.set(false);
        this.snackBar.open('Failed to claim task.', 'Close', { duration: 3000 });
      },
    });
  }

  openCompleteDialog(): void {
    const t = this.task();
    if (!t) return;

    const dialogRef = this.dialog.open(CompleteDialog, {
      width: '480px',
      data: { taskName: t.taskName, elementId: t.elementId },
    });

    dialogRef.afterClosed().subscribe((result: {
      variables?: Record<string, unknown>;
      decision?: 'APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';
      correctionReason?: string;
    } | undefined) => {
      if (result === undefined) return;
      this.completeByElement(result.variables, result.decision, result.correctionReason);
    });
  }

  private completeByElement(
    variables?: Record<string, unknown>,
    decision?: 'APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT',
    correctionReason?: string
  ): void {
    const t = this.task();
    if (!t) return;
    this.completing.set(true);
    this.taskService
      .completeTaskByElement(t.businessKey, t.elementId, {
        variables,
        changedBy: this.currentUser,
        decision,
        correctionReason,
      })
      .subscribe({
        next: (updated) => {
          this.task.set(updated);
          this.formValues.set(updated.variables ?? {});
          this.completing.set(false);
          this.snackBar.open('Task completed.', 'Close', { duration: 3000 });
          this.loadNotes(t.businessKey);
          this.startPolling();
        },
        error: () => {
          this.completing.set(false);
          this.snackBar.open('Failed to complete task.', 'Close', { duration: 3000 });
        },
      });
  }

  private doComplete(): void {
    const t = this.task();
    if (!t || this.completing()) return;
    this.completing.set(true);
    this.formErrors.set({});
    this.taskService
      .completeTask(t.userTaskKey, {
        variables: this.formValues(),
        changedBy: this.currentUser,
      })
      .subscribe({
        next: (updated) => {
          this.task.set(updated);
          this.formValues.set(updated.variables ?? {});
          this.formErrors.set({});
          this.completing.set(false);
          this.snackBar.open('Task completed.', 'Close', { duration: 3000 });
          this.loadNotes(t.businessKey);
          this.startPolling();
        },
        error: (err) => {
          this.completing.set(false);
          const violations = err?.error?.violations;
          if (violations && typeof violations === 'object') {
            const fieldErrors: Record<string, string[]> = {};
            for (const [key, messages] of Object.entries(violations as Record<string, unknown>)) {
              if (Array.isArray(messages)) {
                fieldErrors[key] = messages as string[];
              } else if (messages != null) {
                fieldErrors[key] = [String(messages)];
              }
            }
            this.formErrors.set(fieldErrors);
            this.snackBar.open('Please correct the highlighted fields.', 'Close', { duration: 5000 });
          } else {
            this.snackBar.open('Failed to complete task.', 'Close', { duration: 3000 });
          }
        },
      });
  }

  private startPolling(): void {
    this.stopPolling();
    this.polling.set(true);
    this.pollCount = 0;
    this.pollFollowUp();
  }

  private pollFollowUp(): void {
    const bk = this.task()?.businessKey;
    if (!bk) {
      this.polling.set(false);
      return;
    }

    this.pollCount++;
    this.taskService.getApplicationTasks(bk).subscribe({
      next: (tasks) => {
        const t = this.task();
        const openTasks = tasks.filter(
          (tk) => tk.state === 'CREATED' || tk.state === 'ASSIGNED'
        );
        const next = openTasks.find((tk) => tk.userTaskKey !== t?.userTaskKey) ?? null;

        if (next) {
          this.nextTask.set(next);
          this.polling.set(false);
          return;
        }

        if (this.pollCount < this.maxPolls) {
          this.pollTimer = setTimeout(() => this.pollFollowUp(), 2000);
        } else {
          this.polling.set(false);
          this.processCompleted.set(true);
        }
      },
      error: () => {
        if (this.pollCount < this.maxPolls) {
          this.pollTimer = setTimeout(() => this.pollFollowUp(), 2000);
        } else {
          this.polling.set(false);
        }
      },
    });
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  navigateToNextTask(): void {
    const nt = this.nextTask();
    if (nt) {
      this.router.navigate(['/tasks', nt.userTaskKey]);
    }
  }

  canClaim(): boolean {
    return this.task()?.state === 'CREATED' && !this.autoClaiming();
  }

  canComplete(): boolean {
    const t = this.task();
    return !!t && !this.isTerminal() && t.state === 'ASSIGNED' && t.assignee === this.currentUser && this.hasRequiredRole();
  }

  isTerminal(): boolean {
    return ['COMPLETED', 'CANCELED'].includes(this.task()?.state ?? '');
  }

  viewApplication(): void {
    const key = this.task()?.businessKey;
    if (key) this.router.navigate(['/applications', key, 'review']);
  }

  /**
   * Citizen-facing resubmission. Only the CITIZEN who owns the correction
   * may resubmit, and only while the application is awaiting correction
   * (INFORMATION_REQUESTED). Completes the engine task to route the instance
   * back to the originating step.
   */
  canResubmit(): boolean {
    const t = this.task();
    const app = this.application();
    if (!t || !app) return false;
    if (!this.isCitizen()) return false;
    if (t.elementId !== 'Citizen_Resubmit') return false;
    if (t.state !== 'ASSIGNED') return false;
    return app.applicationStatus === 'INFORMATION_REQUESTED';
  }

  /**
   * Derives the BPMN gateway return target from the latest correction-request
   * note, so PAYMENT / SUPERVISOR corrections loop back to the correct review
   * step instead of always returning to REVIEW.
   */
  private deriveReturnTo(): string {
    const correction = [...this.notes()]
      .reverse()
      .find((n) => n.noteType === 'CORRECTION_REQUEST');
    const step = correction?.correctionStep ?? '';
    if (step.startsWith('PAYMENT')) return 'PAYMENT';
    if (step.startsWith('SUPERVISOR')) return 'SUPERVISOR';
    if (step.startsWith('DOCUMENT_VERIFICATION')) return 'REVIEW';
    return 'REVIEW';
  }

  resubmit(): void {
    const t = this.task();
    const app = this.application();
    if (!t || !app || this.resubmitting()) return;
    this.resubmitting.set(true);
    this.taskService
      .citizenResubmit(t.businessKey, {
        username: this.currentUser,
        returnTo: this.deriveReturnTo(),
        message: undefined,
      })
      .subscribe({
        next: () => {
          this.resubmitting.set(false);
          this.snackBar.open('Application resubmitted for review.', 'Close', { duration: 3000 });
          this.loadNotes(t.businessKey);
          this.load();
        },
        error: () => {
          this.resubmitting.set(false);
          this.snackBar.open('Resubmission failed.', 'Close', { duration: 3000 });
        },
      });
  }

  isCitizen(): boolean {
    return this.authService.userRole() === 'CITIZEN';
  }

  noteIcon(type: string): string {
    switch (type) {
      case 'CORRECTION_REQUEST': return 'assignment_late';
      case 'RESUBMISSION': return 'send';
      case 'SYSTEM': return 'info';
      default: return 'comment';
    }
  }

  protected humanSize(bytes: number | null | undefined): string {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected newId(): string {
    return crypto.randomUUID();
  }

  // ── Form event handlers ──────────────────────────────────────────

  onFormChanged(values: Record<string, unknown>): void {
    this.formValues.set(values);
  }

  onFormSubmitted(values: Record<string, unknown>): void {
    this.formValues.set(values);
    this.doComplete();
  }

  onFormInvalid(errors: Record<string, string[]>): void {
    this.formErrors.set(errors);
    const detail = Object.entries(errors)
      .map(([key, messages]) => `${key}: ${messages.join(', ')}`)
      .join('; ');
    this.snackBar.open(
      detail ? `Please correct: ${detail}` : 'Please correct the highlighted fields.',
      'Close',
      { duration: 5000 }
    );
  }

  onRenderError(error: string): void {
    this.formError.set(error);
    this.snackBar.open(`Form rendering error: ${error}`, 'Close', { duration: 8000 });
  }

  // ── File upload pass-through (mirrors apply page) ────────────────

  protected onFormJsFileFields(fields: FormJsFileField[]): void {
    const mapped: FormField[] = fields.map((f) => ({
      key: f.key,
      label: f.label || f.key,
      type: 'FILE',
      required: !!f.required,
      allowedValues: [],
      multiple: !!f.multiple,
      accept: f.accept,
      maxFiles: f.maxFiles,
      maxFileSizeMb: f.maxFileSizeMb,
      maxTotalSizeMb: f.maxTotalSizeMb,
    }));
    this.formJsFileFields.set(mapped);
  }

  protected onFileSelected(field: FormField, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const uploads = { ...this.fileUploads() };
    uploads[field.key] = { file, uploading: false, progress: 0 };
    this.fileUploads.set(uploads);

    this.uploadFile(field.key, file);
  }

  protected onMultiFileChanged(fieldKey: string, files: { id: string; originalName: string; mimeType: string; sizeBytes: number; downloadUrl: string; storedName: string; bucketName?: string }[]): void {
    this.valuesForKey(fieldKey, files.map((file) => ({
      id: file.id,
      originalFileName: file.originalName,
      contentType: file.mimeType,
      size: file.sizeBytes,
      storageUrl: file.downloadUrl,
      bucketName: file.bucketName,
      objectName: file.storedName,
    })));

    const uploads = { ...this.fileUploads() };
    uploads[fieldKey] = { file: null, uploading: false, progress: 100 };
    this.fileUploads.set(uploads);
  }

  private valuesForKey(key: string, value: unknown): void {
    this.formValues.set({ ...this.formValues(), [key]: value });
  }

  private async uploadFile(fieldKey: string, file: File): Promise<void> {
    const uploads = { ...this.fileUploads() };
    uploads[fieldKey] = { ...uploads[fieldKey]!, uploading: true, progress: 0 };
    this.fileUploads.set(uploads);
    this.submitting.set(true);

    try {
      const appId = this.application()?.applicationId || crypto.randomUUID();
      const contentType = file.type || 'application/octet-stream';
      const fileId = crypto.randomUUID();
      const req = { applicationId: appId, fileName: file.name, contentType };

      const response = await firstValueFrom(this.appService.getPresignedUploadUrl(req));
      if (!response) throw new Error('Failed to get presigned URL');

      const uploadResponse = await fetch(response.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': contentType },
      });

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.statusText}`);
      }

      const uploadedRef = {
        id: fileId,
        bucket: response.bucket,
        bucketName: response.bucket,
        objectName: response.objectName,
        downloadUrl: response.downloadUrl,
        contentType,
      };

      const u2 = { ...this.fileUploads() };
      u2[fieldKey] = { ...u2[fieldKey]!, uploading: false, progress: 100, uploadedRef };
      this.fileUploads.set(u2);

      this.formValues.set({ ...this.formValues(), [fieldKey]: {
        id: fileId,
        originalFileName: file.name,
        contentType,
        size: file.size,
        storageUrl: response.downloadUrl,
        bucketName: response.bucket,
        objectName: response.objectName,
      }});

      this.snackBar.open(`File "${file.name}" uploaded successfully`, 'Close', { duration: 3000 });
    } catch (error) {
      console.error('File upload failed:', error);
      this.snackBar.open(`Failed to upload "${file.name}": ${error instanceof Error ? error.message : 'Unknown error'}`, 'Close', { duration: 5000 });

      const u3 = { ...this.fileUploads() };
      u3[fieldKey] = { ...u3[fieldKey]!, uploading: false, progress: 0 };
      this.fileUploads.set(u3);
    } finally {
      this.submitting.set(Object.values(this.fileUploads()).some(u => u.uploading));
    }
  }

  protected removeFile(fieldKey: string): void {
    const uploads = { ...this.fileUploads() };
    delete uploads[fieldKey];
    this.fileUploads.set(uploads);
    this.formValues.set({ ...this.formValues(), [fieldKey]: undefined });
  }

  protected getFileUploadStatus(fieldKey: string): { file: File | null; uploading: boolean; progress: number; uploadedRef?: { id: string; bucket: string; bucketName: string; objectName: string; downloadUrl: string; contentType: string } } | null {
    return this.fileUploads()[fieldKey] || null;
  }

  // ── Documents ────────────────────────────────────────────────────

  previewDocument(doc: UploadedDocument): void {
    if (doc.storageUrl) {
      window.open(doc.storageUrl, '_blank');
    }
  }

  downloadDocument(doc: UploadedDocument): void {
    if (doc.storageUrl) {
      const link = document.createElement('a');
      link.href = doc.storageUrl;
      link.download = doc.originalFileName;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }
}

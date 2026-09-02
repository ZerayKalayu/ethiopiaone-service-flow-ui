import { Component, inject, input, OnInit, OnDestroy, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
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

import { TaskService } from '../../../../core/services/task.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { WorkflowTaskDetail, TaskNote } from '../../../../core/models/task.model';
import { ApplicationDetailsResponse } from '../../../../core/models/citizen-application.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CompleteDialog } from './complete-dialog';

@Component({
  selector: 'app-task-detail',
  imports: [
    DatePipe,
    RouterLink,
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
    PageHeader,
    StatusBadge,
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

  private get currentUser(): string {
    return this.authService.currentUser()?.username ?? '';
  }
  private pollTimer: ReturnType<typeof setTimeout> | null = null;
  private pollCount = 0;
  private readonly maxPolls = 15;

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

    const key = Number(this.userTaskKey());
    if (isNaN(key)) {
      this.error.set('Invalid task key.');
      this.loading.set(false);
      return;
    }

    this.taskService.getTask(key).subscribe({
      next: (task) => {
        this.task.set(task);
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
        this.autoClaiming.set(false);
        this.snackBar.open('Task auto-claimed for you.', 'Close', { duration: 2000 });
      },
      error: () => {
        this.taskService.getTask(key).subscribe({
          next: (task) => this.task.set(task),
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
    return t?.state === 'ASSIGNED' && t.assignee === this.currentUser;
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
}

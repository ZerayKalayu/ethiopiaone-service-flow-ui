import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../../core/services/auth.service';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { CustomWfInstanceRow, CustomWfTaskRow } from '../../../../core/models/custom-workflow.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { CustomTaskCompleteDialog } from './task-complete-dialog';

@Component({
  selector: 'app-custom-tasks',
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatChipsModule,
    MatDialogModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './tasks.html',
  styleUrls: ['./tasks.scss'],
})
export class CustomTasksPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly authService = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  protected readonly tasks = signal<CustomWfTaskRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly busy = signal<number | null>(null);
  protected readonly stateFilter = signal<'CREATED' | 'ASSIGNED' | 'COMPLETED'>('CREATED');

  protected readonly currentUser = computed(() => this.authService.currentUser()?.username ?? '');
  protected readonly columns = ['id', 'instanceKey', 'taskName', 'candidateGroups', 'assignee', 'state', 'actions'];

  constructor() {
    this.loadTasks();
  }

  loadTasks(): void {
    this.loading.set(true);
    this.service.listTasks(this.stateFilter()).subscribe({
      next: (rows) => {
        this.tasks.set(rows);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.snackBar.open('Failed to load custom tasks.', 'Close', { duration: 3000 });
      },
    });
  }

  setState(state: 'CREATED' | 'ASSIGNED' | 'COMPLETED'): void {
    this.stateFilter.set(state);
    this.loadTasks();
  }

  canClaim(task: CustomWfTaskRow): boolean {
    if (task.state !== 'CREATED') return false;
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (!task.candidateGroups) return true;
    const groups = task.candidateGroups.split(',').map((g) => g.trim());
    return user.workflowRoles.some((r) => groups.includes(r));
  }

  claim(task: CustomWfTaskRow): void {
    this.busy.set(task.id);
    this.service.claimTask(task.id, this.currentUser()).subscribe({
      next: () => {
        this.busy.set(null);
        this.snackBar.open('Task claimed.', 'Close', { duration: 2000 });
        this.loadTasks();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        const msg = err.error?.error || 'Claim failed';
        this.snackBar.open(msg, 'Dismiss', { duration: 5000 });
        this.loadTasks();
      },
    });
  }

  /**
   * Opens the completion dialog (bound form + variables) and completes the
   * task with what the officer submitted. Completing with no variables would
   * leave the citizen application stuck: role-inferred actions such as
   * REVIEWER → VERIFY_DOCUMENTS only advance when a decision variable
   * (docValid, paymentValid, approved) says so.
   */
  complete(task: CustomWfTaskRow): void {
    this.dialog
      .open(CustomTaskCompleteDialog, { width: '560px', data: task })
      .afterClosed()
      .subscribe((result) => {
        if (!result) {
          return;
        }
        this.doComplete(task, result.variables);
      });
  }

  private doComplete(task: CustomWfTaskRow, variables: Record<string, unknown>): void {
    this.busy.set(task.id);
    this.service.completeTask(task.id, variables).subscribe({
      next: (instance: CustomWfInstanceRow) => {
        this.busy.set(null);
        this.snackBar.open(
          `Task completed · instance now ${instance.status}`,
          'Close',
          { duration: 3000 }
        );
        this.loadTasks();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(null);
        const msg = err.error?.error || 'Complete failed';
        this.snackBar.open(msg, 'Dismiss', { duration: 5000 });
        this.loadTasks();
      },
    });
  }
}
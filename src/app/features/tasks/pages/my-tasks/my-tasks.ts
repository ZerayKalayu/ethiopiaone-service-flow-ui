import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { TaskService } from '../../../../core/services/task.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { WorkflowTaskWorklistItem } from '../../../../core/models/task.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-my-tasks',
  imports: [
    DatePipe,
    FormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatChipsModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './my-tasks.html',
  styleUrls: ['./my-tasks.scss'],
})
export class MyTasksPage implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly authService = inject(AuthService);
  private readonly customWorkflowService: CustomWorkflowService = inject(CustomWorkflowService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly currentUser = computed(() => this.authService.currentUser()?.username ?? '');

  protected readonly columns = [
    'taskName',
    'businessKey',
    'applicantFullName',
    'serviceName',
    'requiredRole',
    'state',
    'createdAt',
    'actions',
  ];

  protected readonly tasks = signal<WorkflowTaskWorklistItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly claiming = signal<number | null>(null);

  protected readonly filter = signal('');

  protected readonly filteredTasks = signal<WorkflowTaskWorklistItem[]>([]);

  ngOnInit(): void {
    const appFilter = this.route.snapshot.queryParamMap.get('application');
    if (appFilter) {
      this.filter.set(appFilter);
    }
    this.loadTasks();
  }

  loadTasks(): void {
    this.loading.set(true);
    this.error.set('');
    this.taskService.getWorklist(undefined, undefined, this.currentUser()).subscribe({
      next: (tasks) => {
        this.tasks.set(tasks);
        this.applyFilter();
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load tasks.');
        this.loading.set(false);
      },
    });
  }

  applyFilter(): void {
    const term = this.filter().toLowerCase();
    if (!term) {
      this.filteredTasks.set(this.tasks());
      return;
    }
    this.filteredTasks.set(
      this.tasks().filter(
        (t) =>
          t.taskName?.toLowerCase().includes(term) ||
          t.businessKey?.toLowerCase().includes(term) ||
          t.applicantFullName?.toLowerCase().includes(term) ||
          t.serviceName?.toLowerCase().includes(term)
      )
    );
  }

  onFilterChange(value: string): void {
    this.filter.set(value);
    this.applyFilter();
  }

  claim(task: WorkflowTaskWorklistItem): void {
    if (task.engineType === 'CUSTOM') {
      this.claimCustom(task);
      return;
    }
    this.claiming.set(task.userTaskKey);
    this.taskService.claimTask(task.userTaskKey, { assignee: this.currentUser(), changedBy: this.currentUser() }).subscribe({
      next: () => {
        this.claiming.set(null);
        this.snackBar.open('Task claimed. Opening task…', 'Close', { duration: 2000 });
        this.openTask(task);
      },
      error: () => {
        this.claiming.set(null);
        this.snackBar.open('Failed to claim task.', 'Close', { duration: 3000 });
      },
    });
  }

  private claimCustom(task: WorkflowTaskWorklistItem): void {
    this.claiming.set(task.userTaskKey);
    this.customWorkflowService.claimTask(task.userTaskKey, this.currentUser()).subscribe({
      next: () => {
        this.claiming.set(null);
        this.snackBar.open('Task claimed. Opening instance…', 'Close', { duration: 2000 });
        this.openTask(task);
      },
      error: () => {
        this.claiming.set(null);
        this.snackBar.open('Failed to claim custom task.', 'Close', { duration: 3000 });
      },
    });
  }

  openTask(task: WorkflowTaskWorklistItem): void {
    if (task.engineType === 'CUSTOM' && task.instanceKey) {
      this.router.navigate(['/custom-workflow/instances', task.instanceKey]);
      return;
    }
    this.router.navigate(['/tasks', task.userTaskKey]);
  }

  isMyTask(task: WorkflowTaskWorklistItem): boolean {
    return task.assignee === this.currentUser();
  }

  canClaim(task: WorkflowTaskWorklistItem): boolean {
    if (task.state !== 'CREATED') return false;
    const user = this.authService.currentUser();
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    if (!task.requiredRole) return true;
    return user.workflowRoles.includes(task.requiredRole);
  }

  trackByKey(_: number, item: WorkflowTaskWorklistItem): number {
    return item.userTaskKey;
  }
}

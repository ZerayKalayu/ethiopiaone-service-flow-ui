import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { TasklistProcess } from '../../../../core/models/custom-workflow.model';
import { TasklistHeaderComponent } from '../../components/tasklist-header/tasklist-header';
import {
  StartProcessDialog,
  StartProcessDialogResult,
} from '../../components/start-process-dialog/start-process-dialog';

export type TasklistFormFilter = 'all' | 'requires' | 'not-requires';

@Component({
  selector: 'app-tasklist-processes',
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDialogModule,
    TasklistHeaderComponent,
  ],
  templateUrl: './processes.html',
  styleUrls: ['./processes.scss'],
})
export class TasklistProcessesPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  protected readonly processes = signal<TasklistProcess[]>([]);
  protected readonly loading = signal(false);
  protected readonly starting = signal<number | null>(null);

  protected readonly search = signal('');
  protected readonly formFilter = signal<TasklistFormFilter>('all');

  protected readonly filteredProcesses = computed(() => {
    const term = this.search().toLowerCase().trim();
    const form = this.formFilter();
    return this.processes().filter((p) => {
      if (form === 'requires' && !p.hasStartForm) return false;
      if (form === 'not-requires' && p.hasStartForm) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) || p.definitionKey.toLowerCase().includes(term)
      );
    });
  });

  constructor() {
    this.loadProcesses();
  }

  loadProcesses(): void {
    this.loading.set(true);
    this.service.listTasklistProcesses().subscribe({
      next: (rows) => {
        this.processes.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Failed to load processes.', 'Close', { duration: 3000 });
      },
    });
  }

  onSearchChange(value: string): void {
    this.search.set(value);
  }

  onFormFilterChange(value: TasklistFormFilter): void {
    this.formFilter.set(value);
  }

  start(process: TasklistProcess): void {
    const dialogRef = this.dialog.open(StartProcessDialog, {
      width: '480px',
      data: { process },
    });
    dialogRef.afterClosed().subscribe((result: StartProcessDialogResult | undefined) => {
      if (!result) {
        return;
      }
      this.starting.set(process.id);
      this.service
        .startInstance({
          definitionId: process.id,
          businessKey: result.businessKey || undefined,
          variables: result.variables,
        })
        .subscribe({
          next: (instance) => {
            this.starting.set(null);
            this.snackBar.open(
              `Instance ${instance.instanceKey} started · ${instance.status}`,
              'Close',
              { duration: 4000 }
            );
          },
          error: (err: HttpErrorResponse) => {
            this.starting.set(null);
            this.snackBar.open(err.error?.error || 'Start failed', 'Dismiss', { duration: 5000 });
          },
        });
    });
  }
}
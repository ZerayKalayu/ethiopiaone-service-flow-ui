import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import {
  CustomWfDefinition,
  CustomWfInstanceRow,
  CustomWfInstanceStatus,
} from '../../../../core/models/custom-workflow.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';

@Component({
  selector: 'app-custom-instances',
  imports: [
    DatePipe,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressBarModule,
    MatChipsModule,
    MatSnackBarModule,
    MatTooltipModule,
    PageHeader,
  ],
  templateUrl: './instances.html',
  styleUrls: ['./instances.scss'],
})
export class CustomInstancesPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly definitions = signal<CustomWfDefinition[]>([]);
  protected readonly instances = signal<CustomWfInstanceRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly starting = signal(false);

  protected readonly selectedDefinition = signal<number | null>(null);
  protected readonly businessKey = signal('');
  protected readonly columns = [
    'instanceKey',
    'definitionKey',
    'businessKey',
    'status',
    'startedAt',
    'actions',
  ];

  constructor() {
    this.loadDefinitions();
    this.loadInstances();
  }

  loadDefinitions(): void {
    this.service.listDefinitions().subscribe({
      next: (defs) => this.definitions.set(defs.filter((d) => d.active)),
      error: (err: HttpErrorResponse) => {},
    });
  }

  loadInstances(): void {
    this.loading.set(true);
    this.service.listInstances().subscribe({
      next: (rows) => {
        this.instances.set(rows);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.snackBar.open('Failed to load custom instances.', 'Close', { duration: 3000 });
      },
    });
  }

  start(): void {
    const defId = this.selectedDefinition();
    if (defId == null) return;
    this.starting.set(true);
    this.service
      .startInstance({
        definitionId: defId,
        businessKey: this.businessKey().trim() || undefined,
      })
      .subscribe({
        next: (instance) => {
          this.starting.set(false);
          this.businessKey.set('');
          this.snackBar.open(
            `Started instance ${instance.instanceKey} (${instance.status})`,
            'OK',
            { duration: 4000 }
          );
          this.loadInstances();
        },
        error: (err: HttpErrorResponse) => {
          this.starting.set(false);
          const msg = err.error?.error || err.message || 'Start failed';
          this.snackBar.open(`Start failed: ${msg}`, 'Dismiss', { duration: 6000 });
        },
      });
  }

  open(key: string): void {
    this.router.navigate(['/custom-workflow/instances', key]);
  }

  terminate(key: string): void {
    this.service.terminateInstance(key).subscribe({
      next: () => {
        this.snackBar.open('Instance terminated', 'OK', { duration: 3000 });
        this.loadInstances();
      },
      error: (err: HttpErrorResponse) => {
        const msg = err.error?.error || err.message || 'Terminate failed';
        this.snackBar.open(`Terminate failed: ${msg}`, 'Dismiss', { duration: 5000 });
      },
    });
  }

  runAction(action: 'suspend' | 'resume' | 'cancel', row: CustomWfInstanceRow): void {
    const call =
      action === 'suspend'
        ? this.service.suspendInstance(row.instanceKey)
        : action === 'resume'
          ? this.service.resumeInstance(row.instanceKey)
          : this.service.cancelInstance(row.instanceKey);
    call.subscribe({
      next: () => {
        this.snackBar.open(`Instance ${action}ed`, 'OK', { duration: 3000 });
        this.loadInstances();
      },
      error: (err: HttpErrorResponse) => {
        const msg = err.error?.error || err.message || `${action} failed`;
        this.snackBar.open(`${msg}`, 'Dismiss', { duration: 5000 });
      },
    });
  }

  statusClass(status: CustomWfInstanceStatus): string {
    return status.toLowerCase();
  }
}
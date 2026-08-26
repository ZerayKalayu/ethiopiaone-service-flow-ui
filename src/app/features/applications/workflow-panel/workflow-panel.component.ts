import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatListModule } from '@angular/material/list';

import {
  AllowedTransition,
  TransitionRequest,
  WORKFLOW_STEPS,
  WorkflowState,
} from '../../../core/models/workflow.model';
import { WorkflowService } from '../../../core/services/workflow.service';
import { DocumentService, UploadedDocument } from '../../../core/services/document.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { StatusLabelPipe } from '../../../shared/pipes/status-label.pipe';
import { TransitionDialog } from './transition-dialog';
import { BpmnViewerComponent } from './bpmn-viewer.component';
import { DocumentViewerDialog, DocumentViewerData } from './document-viewer-dialog';

@Component({
  selector: 'app-workflow-panel',
  imports: [
    DatePipe,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatDialogModule,
    MatTooltipModule,
    MatListModule,
    StatusBadge,
    StatusLabelPipe,
    BpmnViewerComponent,
  ],
  templateUrl: './workflow-panel.component.html',
  styleUrls: ['./workflow-panel.component.scss'],
})
export class WorkflowPanelComponent {
  readonly referenceNumber = input.required<string>();
  readonly stateChanged = output<WorkflowState>();

  private readonly workflowService = inject(WorkflowService);
  private readonly documentService = inject(DocumentService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly workflowSteps = WORKFLOW_STEPS;

  readonly state = signal<WorkflowState | null>(null);
  readonly loading = signal(false);
  readonly transitioning = signal(false);
  readonly error = signal('');
  readonly documents = signal<UploadedDocument[]>([]);

  readonly currentStepIndex = computed(() => {
    const workflowState = this.state();
    return workflowState
      ? this.workflowSteps.findIndex((item) => item.step === workflowState.currentStep)
      : -1;
  });

  constructor() {
    effect(() => {
      const referenceNumber = this.referenceNumber();
      if (referenceNumber?.trim()) {
        this.loadWorkflowState();
        this.loadDocuments();
      }
    });
  }

  loadWorkflowState(): void {
    this.loading.set(true);
    this.error.set('');

    this.workflowService.getWorkflowState(this.referenceNumber()).subscribe({
      next: (state) => {
        this.state.set(state);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load workflow state.');
        this.loading.set(false);
      },
    });
  }

  loadDocuments(): void {
    this.documentService.getDocumentsByApplicationNumber(this.referenceNumber()).subscribe({
      next: (docs) => this.documents.set(docs),
      error: () => this.documents.set([]),
    });
  }

  viewDocument(doc: UploadedDocument): void {
    this.dialog.open(DocumentViewerDialog, {
      data: {
        id: doc.id,
        fileName: doc.originalFileName,
        contentType: doc.contentType,
        objectName: doc.objectName,
        bucketName: doc.bucketName,
      } as DocumentViewerData,
      width: '90vw',
      maxWidth: '1000px',
      height: '80vh',
    });
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  getStepStatus(stepIndex: number): 'completed' | 'current' | 'pending' {
    const current = this.currentStepIndex();
    if (current === -1) return 'pending';
    if (stepIndex < current) return 'completed';
    if (stepIndex === current) return 'current';
    return 'pending';
  }

  isTerminal(): boolean {
    return ['APPROVED', 'REJECTED', 'COMPLETED', 'CANCELLED'].includes(
      this.state()?.currentStatus ?? ''
    );
  }

  onActionClick(transition: AllowedTransition): void {
    if (this.transitioning()) return;

    const dialogRef = this.dialog.open(TransitionDialog, {
      data: { transition, state: this.state() },
      width: '460px',
    });

    dialogRef.afterClosed().subscribe((comment: string | undefined) => {
      if (comment === undefined) return;
      this.confirmTransition(transition, comment);
    });
  }

  private confirmTransition(transition: AllowedTransition, comment: string): void {
    const request: TransitionRequest = {
      toStatus: transition.toStatus,
      toStep: transition.toStep,
      outcome: transition.outcome,
      comment: comment.trim() || undefined,
    };

    this.transitioning.set(true);

    this.workflowService.transition(this.referenceNumber(), request).subscribe({
      next: (newState) => {
        this.state.set(newState);
        this.transitioning.set(false);
        this.stateChanged.emit(newState);
        this.snackBar.open(
          `Moved to ${newState.currentStep.replace(/_/g, ' ').toLowerCase()}.`,
          'Close',
          { duration: 3000 }
        );
      },
      error: (err) => {
        this.transitioning.set(false);
        this.snackBar.open(
          err?.error?.message ?? 'Transition failed. Please try again.',
          'Close',
          { duration: 4000 }
        );
      },
    });
  }

  trackByStep(_: number, item: { step: string }): string {
    return item.step;
  }

  trackByTransition(_: number, item: AllowedTransition): string {
    return `${item.toStatus}-${item.toStep}`;
  }

  trackByHistory(_: number, item: { changedAt: string }): string {
    return item.changedAt;
  }

  trackByDocument(_: number, item: UploadedDocument): string {
    return item.id;
  }
}

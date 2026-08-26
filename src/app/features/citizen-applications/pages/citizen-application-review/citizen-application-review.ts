import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { TaskService } from '../../../../core/services/task.service';
import {
  ApplicationDetailsResponse,
  UploadedDocument,
} from '../../../../core/models/citizen-application.model';
import { WorkflowTaskDetail } from '../../../../core/models/task.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import {
  DocumentViewerDialog,
  DocumentViewerData,
} from '../../../applications/workflow-panel/document-viewer-dialog';
@Component({
  selector: 'app-citizen-application-review',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatListModule,
    MatDividerModule,
    MatChipsModule,
    MatDialogModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './citizen-application-review.html',
  styleUrls: ['./citizen-application-review.scss'],
})
export class CitizenApplicationReview implements OnInit {
  private readonly service = inject(CitizenApplicationService);
  private readonly taskService = inject(TaskService);
  private readonly dialog = inject(MatDialog);

  /** Bound from the `:referenceNumber` route parameter. */
  readonly referenceNumber = input.required<string>();

  protected readonly application = signal<ApplicationDetailsResponse | null>(null);
  protected readonly openTasks = signal<WorkflowTaskDetail[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly imageDocuments = computed(() =>
    (this.application()?.documents ?? []).filter((doc) =>
      /\.(jpe?g|png|webp|gif)$/i.test(doc.originalFileName)
    )
  );

  protected readonly pdfDocuments = computed(() =>
    (this.application()?.documents ?? []).filter((doc) =>
      /\.pdf$/i.test(doc.originalFileName)
    )
  );

  protected readonly otherDocuments = computed(() =>
    (this.application()?.documents ?? []).filter(
      (doc) => !/\.(jpe?g|png|webp|gif|pdf)$/i.test(doc.originalFileName)
    )
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.service.getApplication(this.referenceNumber()).subscribe({
      next: (application) => {
        this.application.set(application);
        this.loading.set(false);
        this.loadTasks();
      },
      error: () => {
        this.error.set('Failed to load the application details.');
        this.loading.set(false);
      },
    });
  }

  private loadTasks(): void {
    this.taskService.getApplicationTasks(this.referenceNumber()).subscribe({
      next: (tasks) => this.openTasks.set(tasks),
      error: () => {},
    });
  }

  previewDocument(doc: UploadedDocument): void {
    let bucketName = doc.bucketName || 'citizen-docs';
    let objectName = doc.objectName || '';
    if (!objectName && doc.storageUrl) {
      const url = doc.storageUrl.replace(/^https?:\/\/[^/]+\//, '');
      const slashIdx = url.indexOf('/');
      if (slashIdx > 0) {
        bucketName = url.substring(0, slashIdx);
        objectName = url.substring(slashIdx + 1);
      }
    }
    const data: DocumentViewerData = {
      id: doc.id,
      fileName: doc.originalFileName,
      contentType: doc.contentType,
      objectName,
      bucketName,
    };
    this.dialog.open(DocumentViewerDialog, {
      data,
      width: '90vw',
      maxWidth: '1000px',
      height: '80vh',
    });
  }
}

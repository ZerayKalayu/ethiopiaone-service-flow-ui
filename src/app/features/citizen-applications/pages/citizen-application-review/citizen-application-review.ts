import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { ApplicationDetailsResponse } from '../../../../core/models/citizen-application.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { DecisionDialog, DecisionDialogData } from './decision-dialog';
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
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule,
    MatListModule,
    MatDividerModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './citizen-application-review.html',
  styleUrls: ['./citizen-application-review.scss'],
})
export class CitizenApplicationReview implements OnInit {
  private readonly service = inject(CitizenApplicationService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  /** Bound from the `:referenceNumber` route parameter. */
  readonly referenceNumber = input.required<string>();

  protected readonly application = signal<ApplicationDetailsResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly submitting = signal(false);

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
      },
      error: () => {
        this.error.set('Failed to load the application details.');
        this.loading.set(false);
      },
    });
  }

  previewDocument(doc: { id: string; originalFileName: string; contentType: string; bucketName?: string; objectName?: string; storageUrl?: string }): void {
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

  openDecision(decision: 'approve' | 'reject'): void {
    const current = this.application();
    if (!current || this.submitting()) return;

    const data: DecisionDialogData = {
      decision,
      referenceNumber: current.referenceNumber,
      currentStatus: current.applicationStatus,
    };

    const dialogRef = this.dialog.open(DecisionDialog, {
      data,
      width: '460px',
    });

    dialogRef.afterClosed().subscribe((comment: string | undefined) => {
      if (comment === undefined) return;
      this.submitDecision(decision, comment);
    });
  }

  private submitDecision(decision: 'approve' | 'reject', comment: string): void {
    const application = this.application();
    if (!application) return;

    this.submitting.set(true);
    const request = { comment };
    const operation =
      decision === 'approve'
        ? this.service.approveApplicationStatus(application.referenceNumber, request)
        : this.service.rejectApplicationStatus(application.referenceNumber, request);

    operation.subscribe({
      next: (updated) => {
        this.application.set({ ...application, applicationStatus: updated.applicationStatus });
        this.submitting.set(false);
        this.snackBar.open(
          `Application ${decision === 'approve' ? 'approved' : 'rejected'}`,
          'Close',
          { duration: 3000 }
        );
      },
      error: () => {
        this.submitting.set(false);
        this.snackBar.open('The decision could not be saved.', 'Close', { duration: 4000 });
      },
    });
  }
}

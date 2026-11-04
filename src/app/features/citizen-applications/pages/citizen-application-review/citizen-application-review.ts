import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { TaskService } from '../../../../core/services/task.service';
import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { ServiceCatalogService } from '../../../../core/services/service-catalog.service';
import { ApplicationFeedbackService } from '../../../../core/services/application-feedback.service';
import {
  ApplicationDetailsResponse,
  UploadedDocument,
} from '../../../../core/models/citizen-application.model';
import { WorkflowTaskDetail } from '../../../../core/models/task.model';
import {
  ApplicationComment,
  CommentVisibility,
  CommentType,
  InfoRequest,
  InfoRequestItem,
  InfoRequestItemKind,
  InfoRequestStatus,
} from '../../../../core/models/feedback.model';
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
    FormsModule,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatListModule,
    MatDividerModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatExpansionModule,
    MatDialogModule,
    MatSnackBarModule,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './citizen-application-review.html',
  styleUrls: ['./citizen-application-review.scss'],
})
export class CitizenApplicationReview implements OnInit {
  private readonly service = inject(CitizenApplicationService);
  private readonly taskService = inject(TaskService);
  private readonly customWorkflow = inject(CustomWorkflowService);
  private readonly catalog = inject(ServiceCatalogService);
  private readonly feedback = inject(ApplicationFeedbackService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  /** Bound from the `:referenceNumber` route parameter. */
  readonly referenceNumber = input.required<string>();

  protected readonly application = signal<ApplicationDetailsResponse | null>(null);
  protected readonly openTasks = signal<WorkflowTaskDetail[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly formLabelMap = signal<Record<string, string>>({});

  /* ── Feedback (comments + info requests) ── */
  protected readonly comments = signal<ApplicationComment[]>([]);
  protected readonly infoRequests = signal<InfoRequest[]>([]);
  protected readonly loadingComments = signal(false);
  protected readonly loadingInfoRequests = signal(false);
  protected readonly errorComments = signal('');
  protected readonly errorInfoRequests = signal('');
  protected readonly newCommentBody = signal('');
  protected readonly newCommentVisibility = signal<CommentVisibility>(CommentVisibility.INTERNAL);
  protected readonly newInfoRequestItems = signal<{ kind: InfoRequestItemKind; label: string; required: boolean }[]>([]);
  protected readonly newInfoRequestDueDate = signal<string | null>(null);
  protected readonly expandingInfoRequest = signal<string | null>(null);
  protected readonly respondingItem = signal<{ requestId: string; itemId: string; fileIds: string[] } | null>(null);
  protected readonly responseFileIdsInput = signal('');

  /* Expose enums to the template */
  protected readonly CommentVisibility = CommentVisibility;
  protected readonly InfoRequestItemKind = InfoRequestItemKind;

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
        this.loadFormLabels(application);
        this.loadComments();
        this.loadInfoRequests();
      },
      error: () => {
        this.error.set('Failed to load the application details.');
        this.loading.set(false);
      },
    });
  }

  private loadFormLabels(app: ApplicationDetailsResponse): void {
    const anyApp = app as any;
    // An application keeps the form version it was submitted with: read that
    // exact row, not whichever version is live now.
    if (anyApp.formDefinitionId != null) {
      this.customWorkflow.getForm(anyApp.formDefinitionId).subscribe({
        next: (form: any) => {
          this.formLabelMap.set(this.buildLabelMap(form?.schema));
        },
        error: () => {},
      });
      return;
    }
    const formKey = anyApp.formKey || anyApp.formSchemaKey;
    if (formKey) {
      this.customWorkflow.getFormByKey(formKey).subscribe({
        next: (form: any) => {
          this.formLabelMap.set(this.buildLabelMap(form?.schema));
        },
        error: () => {},
      });
      return;
    }
    if ((app as any).serviceId) {
      this.catalog.getFormSchema((app as any).serviceId, (app as any).serviceType || undefined).subscribe({
        next: (schema: any) => {
          const map = this.buildLabelMap(schema?.formSchema || schema);
          if (Object.keys(map).length === 0 && schema?.fields) {
            for (const f of schema.fields) {
              if (f?.key) map[f.key] = f.label || f.key;
            }
          }
          this.formLabelMap.set(map);
        },
        error: () => {},
      });
    }
  }

  private buildLabelMap(schema: any): Record<string, string> {
    const map: Record<string, string> = {};
    if (!schema) return map;
    const walk = (comps: any[]) => {
      if (!Array.isArray(comps)) return;
      for (const c of comps) {
        if (!c || typeof c !== 'object') continue;
        if (Array.isArray(c.components)) walk(c.components);
        const key = c.key || c.id;
        if (key && typeof c.label === 'string') {
          map[key] = c.label;
        }
      }
    };
    if (Array.isArray(schema.components)) {
      walk(schema.components);
      return map;
    }
    if (schema.properties && typeof schema.properties === 'object') {
      for (const [key, prop] of Object.entries(schema.properties)) {
        const p = prop as any;
        if (p?.title) map[key] = p.title;
        else if (p?.label) map[key] = p.label;
      }
    }
    return map;
  }

  protected formDataEntries(app: ApplicationDetailsResponse): { key: string; label: string; value: unknown }[] {
    const data = (app as any).serviceFormData;
    if (!data || typeof data !== 'object') return [];
    const map = this.formLabelMap();
    const entries: { key: string; label: string; value: unknown }[] = [];
    for (const [key, value] of Object.entries(data)) {
      if (key === 'formType' || key === 'travelPurpose' || key === 'destinationCountry' || key === 'processingType' || key === 'businessName' || key === 'businessType' || key === 'capitalAmount') continue;
      if (value === null || value === undefined || value === '') continue;
      if (typeof value === 'object' && !Array.isArray(value)) continue; // skip file objects
      entries.push({ key, label: map[key] || this.humanize(key), value });
    }
    return entries;
  }

  private humanize(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/^./, (s) => s.toUpperCase())
      .trim();
  }

  private loadTasks(): void {
    this.taskService.getApplicationTasks(this.referenceNumber()).subscribe({
      next: (tasks) => this.openTasks.set(tasks),
      error: () => {},
    });
  }

  /* ── Comments ── */

  loadComments(): void {
    const app = this.application();
    if (!app) return;
    this.loadingComments.set(true);
    this.errorComments.set('');
    this.feedback.listComments(app.applicationId).subscribe({
      next: (comments) => this.comments.set(comments),
      error: () => {
        this.errorComments.set('Failed to load comments.');
        this.loadingComments.set(false);
      },
      complete: () => this.loadingComments.set(false),
    });
  }

  addComment(): void {
    const app = this.application();
    if (!app || !this.newCommentBody().trim()) return;
    this.loadingComments.set(true);
    this.feedback
      .addComment(app.applicationId, this.newCommentBody(), this.newCommentVisibility())
      .subscribe({
        next: (comment) => {
          this.comments.set([...this.comments(), comment]);
          this.newCommentBody.set('');
          this.newCommentVisibility.set(CommentVisibility.INTERNAL);
          this.snackBar.open('Comment added.', 'Close', { duration: 2000 });
        },
        error: () => {
          this.errorComments.set('Failed to add comment.');
          this.snackBar.open('Failed to add comment.', 'Close', { duration: 3000 });
        },
        complete: () => this.loadingComments.set(false),
      });
  }

  /* ── Info requests ── */

  loadInfoRequests(): void {
    const app = this.application();
    if (!app) return;
    this.loadingInfoRequests.set(true);
    this.errorInfoRequests.set('');
    this.feedback.listInfoRequests(app.applicationId).subscribe({
      next: (requests) => this.infoRequests.set(requests),
      error: () => {
        this.errorInfoRequests.set('Failed to load info requests.');
        this.loadingInfoRequests.set(false);
      },
      complete: () => this.loadingInfoRequests.set(false),
    });
  }

  addInfoRequestItem(kind: InfoRequestItemKind, label: string, required: boolean): void {
    if (!label.trim()) return;
    this.newInfoRequestItems.set([
      ...this.newInfoRequestItems(),
      { kind, label: label.trim(), required },
    ]);
  }

  removeInfoRequestItem(index: number): void {
    const items = this.newInfoRequestItems();
    items.splice(index, 1);
    this.newInfoRequestItems.set([...items]);
  }

  createInfoRequest(): void {
    const app = this.application();
    if (!app || this.newInfoRequestItems().length === 0) return;
    this.loadingInfoRequests.set(true);
    this.feedback
      .createInfoRequest(
        app.applicationId,
        this.newInfoRequestItems().map((i) => ({
          kind: i.kind,
          label: i.label,
          required: i.required,
        })),
        this.newInfoRequestDueDate()
      )
      .subscribe({
        next: (request) => {
          this.infoRequests.set([...this.infoRequests(), request]);
          this.newInfoRequestItems.set([]);
          this.newInfoRequestDueDate.set(null);
          this.snackBar.open('Info request created.', 'Close', { duration: 2000 });
        },
        error: () => {
          this.errorInfoRequests.set('Failed to create info request.');
          this.snackBar.open('Failed to create info request.', 'Close', { duration: 3000 });
        },
        complete: () => this.loadingInfoRequests.set(false),
      });
  }

  respondToItem(requestId: string, itemId: string): void {
    const current = this.respondingItem();
    if (current && current.requestId === requestId && current.itemId === itemId) {
      this.respondingItem.set(null);
      return;
    }
    this.respondingItem.set({ requestId, itemId, fileIds: [] });
  }

  submitItemResponse(): void {
    const r = this.respondingItem();
    if (!r) return;
    const app = this.application();
    if (!app) return;
    r.fileIds = this.responseFileIdsInput().split(',').map((s) => s.trim()).filter(Boolean);
    this.feedback
      .respondItem(app.applicationId, r.requestId, r.itemId, r.fileIds)
      .subscribe({
        next: () => {
          this.loadInfoRequests();
          this.respondingItem.set(null);
          this.responseFileIdsInput.set('');
          this.snackBar.open('Response submitted.', 'Close', { duration: 2000 });
        },
        error: () => {
          this.snackBar.open('Failed to submit response.', 'Close', { duration: 3000 });
        },
      });
  }

  /* ── Helpers ── */

  protected visibilityLabel(v: CommentVisibility): string {
    return v === CommentVisibility.CITIZEN_VISIBLE ? 'Citizen visible' : 'Internal';
  }

  protected statusLabel(s: InfoRequestStatus): string {
    return s;
  }

  protected kindLabel(k: InfoRequestItemKind): string {
    return k;
  }

  protected trackByComment(_: number, c: ApplicationComment): string {
    return c.id;
  }

  protected trackByInfoRequest(_: number, r: InfoRequest): string {
    return r.id;
  }

  protected trackByItem(_: number, i: InfoRequestItem): string {
    return i.id;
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

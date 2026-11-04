import { firstValueFrom } from 'rxjs';
import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { EthioFormComponent } from './ethio-form.component';
import { MultiFileUploadFieldComponent } from './multi-file-upload-field.component';

import { PageHeader } from '../../shared/components/page-header/page-header';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { CitizenApplicationService } from '../../core/services/citizen-application.service';
import { CustomWorkflowService } from '../../core/services/custom-workflow.service';
import {
  PublicServiceCategory,
  PublicServiceDefinition,
  PublicServiceType,
  ServiceFormSchema,
  FormField,
} from '../../core/models/service-catalog.model';
import { ApplicationSubmittedResponse, PresignedUploadRequest } from '../../core/models/citizen-application.model';
import { MultiFileFileMeta } from '../../core/models/multi-file.model';
import { environment } from '../../../environments/environment';
import type { FormJsFileField } from './ethio-form.component';

/**
 * Required fields of a raw JSON Schema document, shaped like the flattened
 * `fields` the missing-check consumes. Labels come from the property's
 * `title`/`label` so the "Please correct: X" message names the field the
 * citizen actually sees.
 */
function rawRequiredFields(raw: Record<string, unknown>): FormField[] {
  const required = Array.isArray(raw['required']) ? (raw['required'] as string[]) : [];
  const properties = (raw['properties'] ?? {}) as Record<string, Record<string, unknown>>;
  return required.map((key) => ({
    key,
    label: String(
      properties[key]?.['x-form-js-date-label'] ??
      properties[key]?.['dateLabel'] ??
      properties[key]?.['title'] ??
      properties[key]?.['label'] ??
      key
    ),
    type: 'TEXT' as const,
    required: true,
    allowedValues: [],
  }));
}

/**
 * Schema-driven citizen apply flow: pick a public service (then what they'd like
 * to do with it), render
 * its dynamic form from the backend form schema, collect applicant details and
 * submit. Services without a configured schema fall back to a free-form JSON
 * editor (generic-JSON submissions stay supported).
 */
@Component({
  selector: 'app-apply-page',
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    CurrencyPipe,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatDividerModule,
    PageHeader,
    EthioFormComponent,
    MultiFileUploadFieldComponent,
  ],
  templateUrl: './apply.html',
  styleUrls: ['./apply.scss'],
})
export class ApplyPage implements OnInit {
  private readonly catalog = inject(ServiceCatalogService);
  private readonly citizen = inject(CitizenApplicationService);
  private readonly customWorkflow = inject(CustomWorkflowService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly categories = signal<PublicServiceCategory[]>([]);
  protected readonly services = signal<PublicServiceDefinition[]>([]);
  protected readonly serviceTypes = signal<PublicServiceType[]>([]);
  protected readonly schema = signal<ServiceFormSchema | null>(null);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly result = signal<ApplicationSubmittedResponse | null>(null);
  protected readonly formLoadError = signal<string | null>(null);
  protected readonly formJsFileFields = signal<FormField[]>([]);

  protected selectedServiceId = '';
  protected selectedTypeCode = '';
  protected values: Record<string, unknown> = {};
  protected rawJson = '{}';
  protected jsonInvalid = false;
  protected parsedJson: Record<string, unknown> = {};
  protected formId = signal<string>(''); // forms-js form identifier
  private formKeyFromRoute: string | null = null;

  // File upload state
  protected readonly fileUploads = signal<Record<string, { file: File | null; uploading: boolean; progress: number; uploadedRef?: { id: string; bucket: string; bucketName: string; objectName: string; downloadUrl: string; contentType: string } }>>({});
  protected readonly uploadingFiles = signal(false);
  protected applicationId = crypto.randomUUID();

  /** True when this field is designed as a multi-file field. */
  protected isMultiFileField(field: FormField): boolean {
    // Use multi-file uploader for ALL file fields so the browser file picker
    // supports selecting multiple files at once (Browse File -> multiple select).
    // The backend /api/v2/submissions/{submissionId}/files endpoint handles batching.
    if (field.type === 'FILE') {
      return true;
    }
    return field.multiple === true;
  }

  protected applicant = this.emptyApplicant();

  private emptyApplicant() {
    return {
      fullName: '',
      fatherName: '',
      grandfatherName: '',
      dateOfBirth: '1990-01-01',
      gender: '',
      nationality: 'Ethiopian',
      phoneNumber: '',
      email: '',
      region: '',
      zone: '',
      woreda: '',
      kebele: '',
      houseNumber: '',
    };
  }

  protected startNew(): void {
    this.result.set(null);
    this.selectedServiceId = '';
    this.selectedTypeCode = '';
    this.serviceTypes.set([]);
    this.schema.set(null);
    this.values = {};
    this.rawJson = '{}';
    this.jsonInvalid = false;
    this.parsedJson = {};
    this.formId.set('');
    this.fileUploads.set({});
    this.uploadingFiles.set(false);
    this.applicant = this.emptyApplicant();
    this.applicationId = crypto.randomUUID();
    this.submitLock = false;
    this.submitting.set(false);
  }

  ngOnInit(): void {
    this.loading.set(true);
    // Prefer formKey from query params or navigation state (BPMN ethio:formDefinition)
    const queryKey = this.route.snapshot.queryParamMap.get('formKey') || this.route.snapshot.queryParamMap.get('formkey');
    const state = this.router.getCurrentNavigation()?.extras?.state as { formKey?: string } | undefined;
    this.formKeyFromRoute = queryKey || state?.formKey || null;

    this.catalog.listCategories().subscribe({
      next: (cats) => this.categories.set(cats),
      error: () => this.snackBar.open('Failed to load the service catalog.', 'Close', { duration: 4000 }),
    });
    this.catalog.listServices().subscribe({
      next: (svcs) => this.services.set(svcs),
      error: () => this.snackBar.open('Failed to load available services.', 'Close', { duration: 4000 }),
      complete: () => {
        this.loading.set(false);
        // If formKey provided directly, load it immediately
        if (this.formKeyFromRoute) {
          this.loadSchemaByKey(this.formKeyFromRoute);
        }
      },
    });
  }

  selectedService(): PublicServiceDefinition | null {
    return this.services().find((s) => s.id === this.selectedServiceId) ?? null;
  }

  selectedType(): PublicServiceType | null {
    return this.serviceTypes().find((t) => t.typeCode === this.selectedTypeCode) ?? null;
  }

  categoryName(): string {
    const svc = this.selectedService();
    if (!svc) return '';
    return this.categories().find((c) => c.id === svc.categoryId)?.name ?? '';
  }

  serviceTypesFor(service: PublicServiceDefinition): PublicServiceType[] {
    return this.serviceTypes().filter((t) => t.serviceId === service.id && t.active);
  }

  onServiceChange(): void {
    this.serviceTypes.set([]);
    this.selectedTypeCode = '';
    this.schema.set(null);
    this.values = {};
    this.result.set(null);
    this.applicationId = crypto.randomUUID();
    const svc = this.selectedService();
    if (!svc) return;
    this.catalog.listServiceTypes(svc.id).subscribe({
      next: (types) => {
        this.serviceTypes.set(types);
        // Auto-select the single type when a service has exactly one option.
        const active = types.filter((t) => t.active);
        if (active.length === 1) {
          this.selectedTypeCode = active[0].typeCode;
          this.loadSchema();
        }
      },
      error: () => this.snackBar.open('Failed to load service types.', 'Close', { duration: 4000 }),
    });
  }

  onTypeChange(): void {
    this.result.set(null);
    this.values = {};
    this.applicationId = crypto.randomUUID();
    this.loadSchema();
  }

  private loadSchema(): void {
    const svc = this.selectedService();
    if (!svc) return;
    this.formLoadError.set(null);
    // If formKey is available (from route/state), prefer loading by key
    if (this.formKeyFromRoute) {
      this.loadSchemaByKey(this.formKeyFromRoute);
      return;
    }
    this.catalog.getFormSchema(svc.id, this.selectedTypeCode || undefined).subscribe({
      next: (s) => {
        this.schema.set(s);
        this.formId.set(svc.id);
        this.values = {};
        this.rawJson = '{}';
        this.jsonInvalid = false;
        this.formLoadError.set(null);
        this.applicationId = crypto.randomUUID();
      },
      error: (err) => {
        const msg = err?.status === 404
          ? 'No published form for this service type'
          : 'Failed to load the application form.';
        this.formLoadError.set(msg);
        this.snackBar.open(msg, 'Close', { duration: 4000 });
      },
    });
  }

  private loadSchemaByKey(formKey: string): void {
    this.formLoadError.set(null);
    this.customWorkflow.getFormByKey(formKey).subscribe({
      next: (form: any) => {
        // Map backend form response to ServiceFormSchema shape expected by ethio-form
        const mapped: ServiceFormSchema = {
          serviceId: form.serviceId || '',
          serviceCategory: null,
          bpmnProcessId: null,
          type: form.serviceType || null,
          title: form.title || null,
          configured: true,
          fields: form.fieldKeys?.map((k: string) => ({
            key: k,
            label: k,
            type: 'TEXT',
            required: false,
            allowedValues: [],
          })) || [],
          formSchema: form.schema || null,
          formKey: form.formKey || formKey,
        } as ServiceFormSchema;
        this.schema.set(mapped);
        this.formId.set(form.formKey || formKey);
        this.values = {};
        this.rawJson = '{}';
        this.jsonInvalid = false;
        this.formLoadError.set(null);
        this.applicationId = crypto.randomUUID();
      },
      error: (err) => {
        const msg = err?.status === 404
          ? `No published form found for formKey: ${formKey}. Publish the form in the Modeler or bind it to the package.`
          : 'Failed to load the application form by formKey.';
        this.formLoadError.set(msg);
        this.snackBar.open(msg, 'Close', { duration: 6000 });
        // Fallback to service-based lookup if we have a service selected
        const svc = this.selectedService();
        if (svc) {
          this.catalog.getFormSchema(svc.id, this.selectedTypeCode || undefined).subscribe({
            next: (s) => {
              this.schema.set(s);
              this.formId.set(svc.id);
              this.values = {};
              this.rawJson = '{}';
              this.jsonInvalid = false;
              this.applicationId = crypto.randomUUID();
            },
            error: () => { /* keep error state */ },
          });
        }
      },
    });
  }

  /** form-js owns the inputs, so values arrive from the component rather than ngModel.
   * Writes only real changes back; echoing the same values creates a new object,
   * which re-imports the schema (`[data]` change) and re-fires `changed` forever.
   * Preserves file upload values which are managed separately. */
  onFormChanged(values: Record<string, unknown>): void {
    const fileKeys = Object.keys(this.fileUploads());
    const preservedFiles: Record<string, unknown> = {};
    for (const key of fileKeys) {
      if (this.values[key] != null) {
        preservedFiles[key] = this.values[key];
      }
    }
    const merged = { ...this.values, ...values, ...preservedFiles };
    if (sameValues(merged, this.values)) {
      return;
    }
    this.values = merged;
  }

  onFormSubmitted(values: Record<string, unknown>): void {
    const fileKeys = Object.keys(this.fileUploads());
    const preservedFiles: Record<string, unknown> = {};
    for (const key of fileKeys) {
      if (this.values[key] != null) {
        preservedFiles[key] = this.values[key];
      }
    }
    this.values = { ...values, ...preservedFiles };
  }

  onFormInvalid(errors: Record<string, string[]>): void {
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
    this.snackBar.open(`Form rendering error: ${error}`, 'Close', { duration: 8000 });
  }

  // File upload handling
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

  protected getFilePickerFields(): FormField[] {
    const formJsFields = this.formJsFileFields();
    if (formJsFields.length > 0) {
      return formJsFields;
    }
    const schema = this.schema();
    if (!schema?.fields) return [];
    const legacy = schema.fields.filter((f: FormField) => f.type === 'FILE');
    if (legacy.length > 0) {
      return legacy;
    }
    // Fallback: scan formSchema/components for filepicker
    const rawSchema = (schema.formSchema ?? (schema as unknown as Record<string, unknown>)) as Record<string, unknown> | null;
    if (rawSchema && Array.isArray(rawSchema['components'])) {
      const found: FormField[] = [];
      const walk = (comps: unknown[]) => {
        for (const raw of comps) {
          if (!raw || typeof raw !== 'object') continue;
          const c = raw as Record<string, unknown>;
          if (Array.isArray(c['components'])) walk(c['components'] as unknown[]);
          const t = typeof c['type'] === 'string' ? c['type'].toLowerCase() : '';
          if (t === 'filepicker' || t === 'file' || t === 'fileupload') {
            const key = (c['key'] ?? c['id']) as string | undefined;
            if (key && !found.find((x) => x.key === key)) {
              found.push({
                key,
                label: typeof c['label'] === 'string' ? c['label'] : key,
                type: 'FILE',
                required: !!(c['validate'] as Record<string, unknown> | undefined)?.['required'],
                allowedValues: [],
                multiple: c['multiple'] === true,
                accept: typeof c['accept'] === 'string' ? c['accept'] : undefined,
                maxFiles: numberOrUndefined(c['maxFiles']),
                maxFileSizeMb: numberOrUndefined(c['maxFileSizeMb']),
                maxTotalSizeMb: numberOrUndefined(c['maxTotalSizeMb']),
              });
            }
          }
        }
      };
      walk(rawSchema['components'] as unknown[]);
      if (found.length > 0) {
        this.formJsFileFields.set(found);
        return found;
      }
    }
    return [];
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

  // ── Multi-file upload handler (multiple: true fields) ─────────────────────
  /**
   * Receives the full attached-file list of one field from
   * {@link MultiFileUploadFieldComponent}. The list is stored in `values` so
   * `doSubmit` folds it into the payload's `uploadedDocuments`, which is what
   * the backend turns into `uploaded_documents` rows on submit.
   */
  protected onMultiFileChanged(fieldKey: string, files: MultiFileFileMeta[]): void {
    this.values[fieldKey] = files.map((file) => ({
      id: file.id,
      originalFileName: file.originalName,
      contentType: file.mimeType,
      size: file.sizeBytes,
      storageUrl: file.downloadUrl,
      bucketName: file.bucketName,
      objectName: file.storedName,
    }));

    const uploads = { ...this.fileUploads() };
    uploads[fieldKey] = { file: null, uploading: false, progress: 100 };
    this.fileUploads.set(uploads);
  }

  private async uploadFile(fieldKey: string, file: File): Promise<void> {
    const uploads = { ...this.fileUploads() };
    uploads[fieldKey] = { ...uploads[fieldKey]!, uploading: true, progress: 0 };
    this.fileUploads.set(uploads);
    this.uploadingFiles.set(true);

    try {
      // Get presigned URL
      const applicationId = this.applicationId;
      // Compute once: the presign signature and the PUT header must agree.
      const contentType = file.type || 'application/octet-stream';
      // One id per upload, shared by fileUploads, uploadedDocuments[] and serviceFormData.
      const fileId = crypto.randomUUID();
      const req: PresignedUploadRequest = {
        applicationId,
        fileName: file.name,
        contentType,
      };

      const response = await firstValueFrom(this.citizen.getPresignedUploadUrl(req));
      if (!response) throw new Error('Failed to get presigned URL');

      // Upload directly to MinIO
      const uploadResponse = await fetch(response.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': contentType,
        },
      });

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.statusText}`);
      }

      // Store the uploaded reference
      const uploadedRef = {
        id: fileId,
        bucket: response.bucket,
        bucketName: response.bucket,
        objectName: response.objectName,
        downloadUrl: response.downloadUrl,
        contentType,
      };

      const uploads = { ...this.fileUploads() };
      uploads[fieldKey] = { ...uploads[fieldKey]!, uploading: false, progress: 100, uploadedRef };
      this.fileUploads.set(uploads);

      // Store the reference in form values for submission
      this.values[fieldKey] = {
        id: fileId,
        originalFileName: file.name,
        contentType,
        size: file.size,
        storageUrl: response.downloadUrl,
        bucketName: response.bucket,
        objectName: response.objectName,
      };

      this.snackBar.open(`File "${file.name}" uploaded successfully`, 'Close', { duration: 3000 });
    } catch (error) {
      console.error('File upload failed:', error);
      this.snackBar.open(`Failed to upload "${file.name}": ${error instanceof Error ? error.message : 'Unknown error'}`, 'Close', { duration: 5000 });

      const uploads = { ...this.fileUploads() };
      uploads[fieldKey] = { ...uploads[fieldKey]!, uploading: false, progress: 0 };
      this.fileUploads.set(uploads);
    } finally {
      this.uploadingFiles.set(Object.values(this.fileUploads()).some(u => u.uploading));
    }
  }

  protected getFileUploadStatus(fieldKey: string): { file: File | null; uploading: boolean; progress: number; uploadedRef?: { id: string; bucket: string; bucketName: string; objectName: string; downloadUrl: string; contentType: string } } | null {
    return this.fileUploads()[fieldKey] || null;
  }

  protected removeFile(fieldKey: string): void {
    const uploads = { ...this.fileUploads() };
    delete uploads[fieldKey];
    this.fileUploads.set(uploads);
    delete this.values[fieldKey];
  }

  fieldValue(field: FormField): unknown {
    return this.values[field.key];
  }

  onFieldValue(field: FormField, value: unknown): void {
    if (field.type === 'NUMBER') {
      this.values[field.key] =
        value === '' || value === null || value === undefined
          ? null
          : Number(value);
      return;
    }
    this.values[field.key] = value;
  }

  onSelect(field: FormField, value: unknown): void {
    this.values[field.key] = value;
  }

  numberHint(field: FormField): string {
    if (field.type !== 'NUMBER') return '';
    const min = field.min != null ? `min ${field.min}` : '';
    const max = field.max != null ? `max ${field.max}` : '';
    return [min, max].filter(Boolean).join(' · ');
  }

  categoryNameFor(categoryId: string): string {
    return this.categories().find((c) => c.id === categoryId)?.name ?? '';
  }

  activeSchema(): ServiceFormSchema | null {
    const s = this.schema();
    return s?.configured ? s : null;
  }

  get missingRequired(): FormField[] {
    const schema = this.schema();
    if (!schema || !schema.configured) return [];
    const missing = (fields: FormField[]): FormField[] =>
      fields.filter(
        (f) =>
          f.required &&
          (this.values[f.key] === undefined ||
            this.values[f.key] === null ||
            this.values[f.key] === '')
      );
    // The raw published form carries its own `required` list — the flattened
    // `fields` cannot (that view is TEXT-only), so required checking would
    // silently pass for every package-bound service without this branch.
    if (schema.formSchema) {
      // Mirror the `fllName` -> `fileName` key rewrite performed in
      // ethio-form.component (fromJsonSchema) so required-state tracking uses
      // the same keys the form actually emits.
      const raw = schema.formSchema as Record<string, unknown>;
      const required = Array.isArray(raw['required']) ? (raw['required'] as string[]) : [];
      const properties = (raw['properties'] ?? {}) as Record<string, Record<string, unknown>>;
      return required.map((key) => {
        const k = key === 'fllName' ? 'fileName' : key;
        return {
          key: k,
          label: String(
        properties[key]?.['x-form-js-date-label'] ??
        properties[key]?.['dateLabel'] ??
        properties[key]?.['title'] ??
        properties[key]?.['label'] ??
        key
      ),
          type: 'TEXT' as const,
          required: true,
          allowedValues: [],
        };
      }).filter((f) => this.values[f.key] === undefined || this.values[f.key] === null || this.values[f.key] === '');
    }
    return missing(schema.fields);
  }

  get canSubmit(): boolean {
    if (!this.selectedService() || this.submitting()) return false;
    if (this.uploadingFiles()) return false;
    if (this.result()) return false;
    return true;
  }

  missingLabels(): string {
    return this.missingRequired.map((f) => f.label).join(', ');
  }

  private submitLock = false;

  submit(): void {
    const svc = this.selectedService();
    if (!svc) return;
    if (this.activeSchema() && this.missingRequired.length > 0) {
      this.snackBar.open(
        `Please complete required fields: ${this.missingLabels()}`,
        'Close',
        { duration: 6000 },
      );
      return;
    }
    if (this.result()) return; // Already submitted
    if (this.submitLock || this.submitting()) return; // Prevent double-submit
    this.submitLock = true;
    this.submitting.set(true);

    if (!this.applicant.phoneNumber.trim() || !this.applicant.email.trim()) {
      this.snackBar.open('Phone number and email are required.', 'Close', { duration: 4000 });
      this.submitting.set(false);
      this.submitLock = false;
      return;
    }

    if (this.schema()?.configured) {
      this.jsonInvalid = false;
    } else {
      try {
        this.parsedJson = JSON.parse(this.rawJson);
        this.jsonInvalid = false;
      } catch {
        this.jsonInvalid = true;
        this.snackBar.open('Form data is not valid JSON.', 'Close', { duration: 4000 });
        this.submitting.set(false);
        this.submitLock = false;
        return;
      }
    }

    // Wait for any pending file uploads to complete
    const pendingUploads = Object.values(this.fileUploads()).filter(u => u.uploading);
    if (pendingUploads.length > 0) {
      this.snackBar.open(`Waiting for ${pendingUploads.length} file(s) to finish uploading...`, 'Close', { duration: 3000 });
      this.waitForUploads().then(() => {
        if (this.result()) {
          this.submitting.set(false);
          this.submitLock = false;
          return;
        }
        this.doSubmit(svc);
      });
      return;
    }

    this.doSubmit(svc);
  }

  private async waitForUploads(): Promise<void> {
    while (Object.values(this.fileUploads()).some(u => u.uploading)) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  private doSubmit(svc: PublicServiceDefinition): void {
    if (this.result()) {
      this.submitting.set(false);
      this.submitLock = false;
      return;
    }
    // Build uploadedDocuments: prefer multi-file list from values[fieldKey],
    // fall back to single-file from fileUploads
    const uploadedDocuments: Array<{ id: string; originalFileName: string; contentType: string; size: number; storageUrl: string; bucketName: string; objectName: string }> = [];

    // First, check for multi-file fields (values[fieldKey] is an array)
    const fileFieldKeys = Object.keys(this.fileUploads()).filter(key => this.values[key] instanceof Array);
    for (const key of fileFieldKeys) {
      const multiDocs = this.values[key] as Array<{ id: string; originalFileName: string; contentType: string; size: number; storageUrl: string; bucketName: string; objectName: string }>;
      uploadedDocuments.push(...multiDocs);
    }

    // Then, add single-file uploads from fileUploads that are not already covered by multi-file
    const singleFileKeys = Object.keys(this.fileUploads()).filter(key => !(this.values[key] instanceof Array));
    for (const key of singleFileKeys) {
      const upload = this.fileUploads()[key];
      if (upload?.uploadedRef) {
        // Check if this file is already included in multi-documents (by id)
        const alreadyIncluded = uploadedDocuments.some(d => d.id === upload.uploadedRef!.id);
        if (!alreadyIncluded) {
          uploadedDocuments.push({
            id: upload.uploadedRef!.id,
            originalFileName: upload.file?.name ?? 'attachment',
            contentType: upload.uploadedRef!.contentType,
            size: upload.file?.size ?? 0,
            storageUrl: upload.uploadedRef!.downloadUrl,
            bucketName: upload.uploadedRef!.bucketName,
            objectName: upload.uploadedRef!.objectName,
          });
        }
      }
    }

    const payload = {
      serviceId: svc.id,
      applicationId: this.applicationId,
      serviceName: svc.name,
      serviceCategory: this.categoryName() || svc.name,
      serviceType: this.selectedType()?.typeCode ?? null,
      applicantInfo: { ...this.applicant },
      serviceFormData: this.activeSchema() ? this.values : this.parsedJson,
      uploadedDocuments,
    };

    this.submitting.set(true);
    this.citizen.submitApplication(payload).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.submitLock = true;
        this.router.navigate(['/apply/submitted'], {
          queryParams: {
            applicationNumber: res.applicationNumber,
            applicationStatus: res.applicationStatus,
            serviceName: res.serviceName,
            message: res.message,
          },
        });
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitLock = false;
        const violations: string[] | undefined = err?.error?.violations;
        const message =
          (violations && violations.length ? violations.join(' · ') : null) ??
          err?.error?.message ??
          'Submission failed.';
        this.snackBar.open(`Submission failed: ${message}`, 'Close', { duration: 8000 });
      },
    });
  }
}

function sameValues(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  return aKeys.every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]));
}

/** A positive number from an untyped schema value, or undefined. */
function numberOrUndefined(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

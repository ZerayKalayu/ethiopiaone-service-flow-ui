import { Component, inject, signal, OnInit, ElementRef } from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { EthioFormComponent } from './ethio-form.component';

import { PageHeader } from '../../shared/components/page-header/page-header';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import { CitizenApplicationService } from '../../core/services/citizen-application.service';
import {
  PublicServiceCategory,
  PublicServiceDefinition,
  PublicServiceType,
  ServiceFormSchema,
  FormField,
} from '../../core/models/service-catalog.model';
import { ApplicationSubmittedResponse } from '../../core/models/citizen-application.model';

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
    label: String(properties[key]?.['title'] ?? properties[key]?.['label'] ?? key),
    type: 'TEXT' as const,
    required: true,
    allowedValues: [],
  }));
}

/**
 * Schema-driven citizen apply flow: pick a public service (+ sub-type), render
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
    PageHeader,
    EthioFormComponent,
  ],
  templateUrl: './apply.html',
  styleUrls: ['./apply.scss'],
})
export class ApplyPage implements OnInit {
  private readonly catalog = inject(ServiceCatalogService);
  private readonly citizen = inject(CitizenApplicationService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly categories = signal<PublicServiceCategory[]>([]);
  protected readonly services = signal<PublicServiceDefinition[]>([]);
  protected readonly serviceTypes = signal<PublicServiceType[]>([]);
  protected readonly schema = signal<ServiceFormSchema | null>(null);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly result = signal<ApplicationSubmittedResponse | null>(null);

  protected selectedServiceId = '';
  protected selectedTypeCode = '';
  protected values: Record<string, unknown> = {};
  protected rawJson = '{}';
  protected jsonInvalid = false;
  protected parsedJson: Record<string, unknown> = {};
  protected formId = signal<string>(''); // forms-js form identifier

  protected applicant = {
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

  ngOnInit(): void {
    this.loading.set(true);
    this.catalog.listCategories().subscribe({
      next: (cats) => this.categories.set(cats),
      error: () => this.snackBar.open('Failed to load the service catalog.', 'Close', { duration: 4000 }),
    });
    this.catalog.listServices().subscribe({
      next: (svcs) => this.services.set(svcs),
      error: () => this.snackBar.open('Failed to load available services.', 'Close', { duration: 4000 }),
      complete: () => this.loading.set(false),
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
    this.loadSchema();
  }

  private loadSchema(): void {
    const svc = this.selectedService();
    if (!svc) return;
    this.catalog.getFormSchema(svc.id, this.selectedTypeCode || undefined).subscribe({
      next: (s) => {
        this.schema.set(s);
        this.formId.set(svc.id);
        this.values = {};
        this.rawJson = '{}';
        this.jsonInvalid = false;
      },
      error: () => this.snackBar.open('Failed to load the application form.', 'Close', { duration: 4000 }),
    });
  }

  /** form-js owns the inputs, so values arrive from the component rather than ngModel.
   * Writes only real changes back; echoing the same values creates a new object,
   * which re-imports the schema (`[data]` change) and re-fires `changed` forever. */
  onFormChanged(values: Record<string, unknown>): void {
    const merged = { ...this.values, ...values };
    if (sameValues(merged, this.values)) {
      return;
    }
    this.values = merged;
  }

  onFormSubmitted(values: Record<string, unknown>): void {
    this.values = { ...values };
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
      return missing(rawRequiredFields(schema.formSchema));
    }
    return missing(schema.fields);
  }

  get canSubmit(): boolean {
    if (!this.selectedService() || this.submitting()) return false;
    if (this.activeSchema()) return this.missingRequired.length === 0;
    return true;
  }

  missingLabels(): string {
    return this.missingRequired.map((f) => f.label).join(', ');
  }

  submit(): void {
    const svc = this.selectedService();
    if (!svc) return;
    if (!this.applicant.phoneNumber.trim() || !this.applicant.email.trim()) {
      this.snackBar.open('Phone number and email are required.', 'Close', { duration: 4000 });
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
        return;
      }
    }

    const payload = {
      serviceId: svc.id,
      applicationId: crypto.randomUUID(),
      serviceName: svc.name,
      serviceCategory: this.categoryName() || svc.name,
      serviceType: this.selectedType()?.typeCode ?? null,
      applicantInfo: { ...this.applicant },
      serviceFormData: this.activeSchema() ? normalizeFormData(this.values) : this.parsedJson,
      uploadedDocuments: [],
    };

    this.submitting.set(true);
    this.citizen.submitApplication(payload).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.result.set(res);
      },
      error: (err) => {
        this.submitting.set(false);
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

function normalizeFormData(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      typeof value === 'boolean' ? String(value) : value,
    ])
  );
}
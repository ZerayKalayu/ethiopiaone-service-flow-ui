import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatCardModule } from '@angular/material/card';

export interface CatalogDialogResult<T> {
  data: T;
  save: boolean;
}

// ---------- Organization ----------
export interface OrganizationDialogData {
  organization?: { id: string; code: string; name: string; description?: string | null; active?: boolean } | null;
}

@Component({
  selector: 'app-organization-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.organization ? 'Edit organization' : 'New organization' }}</h2>
    <mat-dialog-content>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Code</mat-label>
          <input matInput name="code" [(ngModel)]="code" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput name="name" [(ngModel)]="name" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Description</mat-label>
          <textarea matInput name="description" [(ngModel)]="description" rows="2"></textarea>
        </mat-form-field>
        <mat-checkbox [(ngModel)]="active" name="active">Active</mat-checkbox>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!code || !name" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class OrganizationDialog {
  private readonly dialogRef = inject(MatDialogRef<OrganizationDialog, CatalogDialogResult<Record<string, unknown>>>);
  protected readonly data: OrganizationDialogData = inject(MAT_DIALOG_DATA);

  protected code = '';
  protected name = '';
  protected description = '';
  protected active = true;

  constructor() {
    const o = this.data.organization;
    if (o) {
      this.code = o.code;
      this.name = o.name;
      this.description = o.description ?? '';
      this.active = o.active ?? true;
    }
  }

  save(): void {
    this.dialogRef.close({
      save: true,
      data: { code: this.code.toUpperCase().trim(), name: this.name.trim(), description: this.description.trim(), active: this.active },
    });
  }
  cancel(): void {
    this.dialogRef.close({ save: false, data: {} });
  }
}

// ---------- Category ----------
export interface CategoryDialogData {
  category?: { id: string; code: string; name: string; description?: string | null; active?: boolean } | null;
}

@Component({
  selector: 'app-category-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.category ? 'Edit category' : 'New category' }}</h2>
    <mat-dialog-content>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Code</mat-label>
          <input matInput name="code" [(ngModel)]="code" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput name="name" [(ngModel)]="name" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Description</mat-label>
          <textarea matInput name="description" [(ngModel)]="description" rows="2"></textarea>
        </mat-form-field>
        <mat-checkbox [(ngModel)]="active" name="active">Active</mat-checkbox>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!code || !name" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class CategoryDialog {
  private readonly dialogRef = inject(MatDialogRef<CategoryDialog, CatalogDialogResult<Record<string, unknown>>>);
  protected readonly data: CategoryDialogData = inject(MAT_DIALOG_DATA);

  protected code = '';
  protected name = '';
  protected description = '';
  protected active = true;

  constructor() {
    const c = this.data.category;
    if (c) {
      this.code = c.code;
      this.name = c.name;
      this.description = c.description ?? '';
      this.active = c.active ?? true;
    }
  }

  save(): void {
    this.dialogRef.close({
      save: true,
      data: { code: this.code.toUpperCase().trim(), name: this.name.trim(), description: this.description.trim(), active: this.active },
    });
  }
  cancel(): void {
    this.dialogRef.close({ save: false, data: {} });
  }
}

// ---------- Service (one row = Service + Type) ----------
export const NEW_CATEGORY = '__new_category';
export const NEW_ORG = '__new_org';
export const NEW_TYPE = '__new_type';

export interface ServiceDialogTypeOption {
  id: string;
  typeCode: string;
  displayName: string;
  cost?: number | null;
  processingDays?: number | null;
}

export interface ServiceDialogProcessOption {
  bpmnProcessId: string;
  version: number;
  deploymentStatus: string;
}

export interface ServiceDialogData {
  service?: { id: string; categoryId: string; orgId?: string; code: string; name: string; description?: string | null; status?: string | null; bpmnProcessId?: string | null } | null;
  type?: ServiceDialogTypeOption | null;
  categories: { id: string; code: string; name: string }[];
  organizations: { id: string; code: string; name: string }[];
  types: ServiceDialogTypeOption[];
  processes: ServiceDialogProcessOption[];
}

export interface ServiceDialogResult {
  service: {
    categoryId: string;
    orgId: string;
    code: string;
    name: string;
    description: string;
    status: string;
    bpmnProcessId: string | null;
    requiresDocuments: boolean;
    online: boolean;
  };
  newCategory: { code: string; name: string; description: string } | null;
  newOrganization: { code: string; name: string; description: string } | null;
  typeMode: 'new' | 'existing';
  existingTypeId: string | null;
  newType: { typeCode: string; displayName: string; cost: number | null; processingDays: number | null } | null;
}

@Component({
  selector: 'app-service-dialog',
  imports: [FormsModule, MatDialogModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatOptionModule, MatDividerModule, MatButtonModule],
  styles: [`
    .inline-card { margin: 12px 0; background: var(--mat-sys-surface-container-low, #f4f5f8); }
    .inline-card mat-card-content { display: flex; flex-direction: column; gap: 8px; }
    .inline-card__title { font-size: 13px; font-weight: 600; margin-bottom: 4px; }
  `],
  template: `
    <h2 mat-dialog-title>{{ data.service ? 'Edit service' : 'New service' }}</h2>
    <mat-dialog-content>
      <form #f="ngForm">

        <mat-form-field appearance="outline">
          <mat-label>Service Category</mat-label>
          <mat-select name="categoryId" [(ngModel)]="categoryId" required>
            @for (c of data.categories; track c.id) {
              <mat-option [value]="c.id">{{ c.name }} ({{ c.code }})</mat-option>
            }
            <mat-divider></mat-divider>
            <mat-option [value]="NEW_CATEGORY">＋ Add new category</mat-option>
          </mat-select>
        </mat-form-field>

        @if (categoryId === NEW_CATEGORY) {
          <mat-card appearance="outlined" class="inline-card">
            <mat-card-content>
              <div class="inline-card__title">New service category</div>
              <mat-form-field appearance="outline">
                <mat-label>Category Code</mat-label>
                <input matInput name="newCatCode" [(ngModel)]="newCatCode" required />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Category Name</mat-label>
                <input matInput name="newCatName" [(ngModel)]="newCatName" required />
              </mat-form-field>
            </mat-card-content>
          </mat-card>
        }

        <mat-form-field appearance="outline">
          <mat-label>Delivering Organization</mat-label>
          <mat-select name="orgId" [(ngModel)]="orgId" required>
            @for (o of data.organizations; track o.id) {
              <mat-option [value]="o.id">{{ o.name }} ({{ o.code }})</mat-option>
            }
            <mat-divider></mat-divider>
            <mat-option [value]="NEW_ORG">＋ Add new organization</mat-option>
          </mat-select>
        </mat-form-field>

        @if (orgId === NEW_ORG) {
          <mat-card appearance="outlined" class="inline-card">
            <mat-card-content>
              <div class="inline-card__title">New organization</div>
              <mat-form-field appearance="outline">
                <mat-label>Org Code</mat-label>
                <input matInput name="newOrgCode" [(ngModel)]="newOrgCode" required />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Org Name</mat-label>
                <input matInput name="newOrgName" [(ngModel)]="newOrgName" required />
              </mat-form-field>
            </mat-card-content>
          </mat-card>
        }

        <mat-form-field appearance="outline">
          <mat-label>Service Code</mat-label>
          <input matInput name="code" [(ngModel)]="code" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Service Name</mat-label>
          <input matInput name="name" [(ngModel)]="name" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>BPMN Process</mat-label>
          <mat-select name="bpmnProcessId" [(ngModel)]="bpmnProcessId">
            @for (p of data.processes; track p.bpmnProcessId) {
              <mat-option [value]="p.bpmnProcessId">
                {{ p.bpmnProcessId }} (v{{ p.version }})
              </mat-option>
            }
            <mat-divider></mat-divider>
            <mat-option [value]="''">— None —</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <mat-select name="status" [(ngModel)]="status">
            <mat-option value="DRAFT">DRAFT</mat-option>
            <mat-option value="ACTIVE">ACTIVE</mat-option>
            <mat-option value="INACTIVE">INACTIVE</mat-option>
            <mat-option value="RETIRED">RETIRED</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Description</mat-label>
          <textarea matInput name="description" [(ngModel)]="description" rows="2"></textarea>
        </mat-form-field>

        <mat-divider></mat-divider>

        <mat-form-field appearance="outline">
          <mat-label>Service Type</mat-label>
          <mat-select name="typeSelection" [(ngModel)]="typeSelection" required>
            @for (t of data.types; track t.id) {
              <mat-option [value]="t.id">{{ t.displayName }} ({{ t.typeCode }})</mat-option>
            }
            <mat-divider></mat-divider>
            <mat-option [value]="NEW_TYPE">＋ Add new type</mat-option>
          </mat-select>
        </mat-form-field>

        @if (typeSelection === NEW_TYPE) {
          <mat-card appearance="outlined" class="inline-card">
            <mat-card-content>
              <div class="inline-card__title">New service type</div>
              <mat-form-field appearance="outline">
                <mat-label>Type Code</mat-label>
                <input matInput name="typeCode" [(ngModel)]="typeCode" required />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Type Display Name</mat-label>
                <input matInput name="typeDisplayName" [(ngModel)]="typeDisplayName" required />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Cost (ETB)</mat-label>
                <input matInput name="typeCost" type="number" [(ngModel)]="typeCost" />
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Processing Days</mat-label>
                <input matInput name="typeDays" type="number" [(ngModel)]="typeDays" />
              </mat-form-field>
            </mat-card-content>
          </mat-card>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary"
        [disabled]="!canSave()"
        (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class ServiceDialog {
  private readonly dialogRef = inject(MatDialogRef<ServiceDialog, CatalogDialogResult<ServiceDialogResult>>);
  protected readonly data: ServiceDialogData = inject(MAT_DIALOG_DATA);
  protected readonly NEW_CATEGORY = NEW_CATEGORY;
  protected readonly NEW_ORG = NEW_ORG;
  protected readonly NEW_TYPE = NEW_TYPE;

  // category selection
  protected categoryId = '';
  // organization selection
  protected orgId = '';
  // new-organization inline fields
  protected newOrgCode = '';
  protected newOrgName = '';
  // new-category inline fields
  protected newCatCode = '';
  protected newCatName = '';
  // service fields
  protected code = '';
  protected name = '';
  protected description = '';
  protected status = 'DRAFT';
  protected bpmnProcessId = '';
  // type selection: an existing type id (when editing) or NEW_TYPE
  protected typeSelection: string = '';
  // new-type inline fields
  protected typeCode = '';
  protected typeDisplayName = '';
  protected typeCost: number | null = null;
  protected typeDays: number | null = null;

  constructor() {
    const s = this.data.service;
    if (s) {
      this.categoryId = s.categoryId;
      this.orgId = s.orgId ?? '';
      this.code = s.code;
      this.name = s.name;
      this.description = s.description ?? '';
      this.status = s.status ?? 'DRAFT';
      this.bpmnProcessId = s.bpmnProcessId ?? '';
    } else if (this.data.categories.length) {
      this.categoryId = this.data.categories[0].id;
    } else {
      this.categoryId = NEW_CATEGORY;
    }
    if (!this.orgId && this.data.organizations.length) {
      this.orgId = this.data.organizations[0].id;
    } else if (!this.orgId) {
      this.orgId = NEW_ORG;
    }

    const t = this.data.type;
    if (t) {
      this.typeSelection = t.id;
      this.typeCode = t.typeCode;
      this.typeDisplayName = t.displayName;
      this.typeCost = t.cost ?? null;
      this.typeDays = t.processingDays ?? null;
    } else {
      this.typeSelection = NEW_TYPE;
    }
  }

  protected get creatingNewCategory(): boolean {
    return this.categoryId === NEW_CATEGORY;
  }

  protected get creatingNewType(): boolean {
    return this.typeSelection === NEW_TYPE;
  }

  protected canSave(): boolean {
    if (!this.code || !this.name || !this.orgId) return false;
    if (this.creatingNewCategory && (!this.newCatCode || !this.newCatName)) return false;
    if (this.creatingNewOrg && (!this.newOrgCode || !this.newOrgName)) return false;
    if (this.creatingNewType && (!this.typeCode || !this.typeDisplayName)) return false;
    return true;
  }

  protected get creatingNewOrg(): boolean {
    return this.orgId === NEW_ORG;
  }

  save(): void {
    const newCategory = this.creatingNewCategory
      ? {
          code: this.newCatCode.toUpperCase().trim(),
          name: this.newCatName.trim(),
          description: '',
        }
      : null;

    const newType = this.creatingNewType
      ? {
          typeCode: (this.typeCode || 'default').toLowerCase().trim(),
          displayName: this.typeDisplayName.trim(),
          cost: this.typeCost,
          processingDays: this.typeDays,
        }
      : null;

    const newOrganization = this.creatingNewOrg
      ? {
          code: this.newOrgCode.toUpperCase().trim(),
          name: this.newOrgName.trim(),
          description: '',
        }
      : null;

    this.dialogRef.close({
      save: true,
      data: {
        service: {
          categoryId: this.categoryId,
          orgId: this.orgId,
          code: this.code.toUpperCase().trim(),
          name: this.name.trim(),
          description: this.description.trim(),
          status: this.status,
          bpmnProcessId: this.bpmnProcessId.trim() || null,
          requiresDocuments: true,
          online: true,
        },
        newCategory,
        newOrganization,
        typeMode: this.creatingNewType ? 'new' : 'existing',
        existingTypeId: this.creatingNewType ? null : this.typeSelection,
        newType,
      },
    });
  }
  cancel(): void {
    this.dialogRef.close({
      save: false,
      data: {
        service: {
          categoryId: '',
          orgId: '',
          code: '',
          name: '',
          description: '',
          status: 'DRAFT',
          bpmnProcessId: null,
          requiresDocuments: true,
          online: true,
        },
        newCategory: null,
        newOrganization: null,
        typeMode: 'new',
        existingTypeId: null,
        newType: null,
      },
    });
  }
}

// ---------- Service type ----------
export interface ServiceTypeDialogData {
  type?: { id: string; serviceId: string; typeCode: string; displayName: string; cost?: number | null; processingDays?: number | null; active?: boolean } | null;
  services: { id: string; code: string; name: string }[];
}

@Component({
  selector: 'app-service-type-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatOptionModule, MatButtonModule, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.type ? 'Edit type' : 'New type' }}</h2>
    <mat-dialog-content>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Service</mat-label>
          <mat-select name="serviceId" [(ngModel)]="serviceId" required>
            @for (s of data.services; track s.id) {
              <mat-option [value]="s.id">{{ s.name }} ({{ s.code }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Type Code</mat-label>
          <input matInput name="typeCode" [(ngModel)]="typeCode" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Display Name</mat-label>
          <input matInput name="displayName" [(ngModel)]="displayName" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Cost (ETB)</mat-label>
          <input matInput name="cost" type="number" [(ngModel)]="cost" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Processing Days</mat-label>
          <input matInput name="processingDays" type="number" [(ngModel)]="processingDays" />
        </mat-form-field>
        <mat-checkbox [(ngModel)]="active" name="active">Active</mat-checkbox>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!serviceId || !typeCode || !displayName" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class ServiceTypeDialog {
  private readonly dialogRef = inject(MatDialogRef<ServiceTypeDialog, CatalogDialogResult<Record<string, unknown>>>);
  protected readonly data: ServiceTypeDialogData = inject(MAT_DIALOG_DATA);

  protected serviceId = '';
  protected typeCode = '';
  protected displayName = '';
  protected cost: number | null = null;
  protected processingDays: number | null = null;
  protected active = true;

  constructor() {
    const t = this.data.type;
    if (t) {
      this.serviceId = t.serviceId;
      this.typeCode = t.typeCode;
      this.displayName = t.displayName;
      this.cost = t.cost ?? null;
      this.processingDays = t.processingDays ?? null;
      this.active = t.active ?? true;
    } else if (this.data.services.length) {
      this.serviceId = this.data.services[0].id;
    }
  }

  save(): void {
    this.dialogRef.close({
      save: true,
      data: {
        serviceId: this.serviceId,
        typeCode: this.typeCode.toUpperCase().trim(),
        displayName: this.displayName.trim(),
        cost: this.cost,
        processingDays: this.processingDays,
        active: this.active,
      },
    });
  }
  cancel(): void {
    this.dialogRef.close({ save: false, data: {} });
  }
}

// ---------- Document ----------
export interface DocumentDialogData {
  doc?: { id: string; serviceTypeId: string; documentName: string; documentCode: string; mandatory?: boolean; maxCount?: number } | null;
  types: { id: string; typeCode: string; displayName: string }[];
}

@Component({
  selector: 'app-document-dialog',
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatOptionModule, MatButtonModule, MatCheckboxModule],
  template: `
    <h2 mat-dialog-title>{{ data.doc ? 'Edit document' : 'New document' }}</h2>
    <mat-dialog-content>
      <form #f="ngForm">
        <mat-form-field appearance="outline">
          <mat-label>Service type</mat-label>
          <mat-select name="serviceTypeId" [(ngModel)]="serviceTypeId" required>
            @for (t of data.types; track t.id) {
              <mat-option [value]="t.id">{{ t.displayName }} ({{ t.typeCode }})</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Document Name</mat-label>
          <input matInput name="documentName" [(ngModel)]="documentName" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Document Code</mat-label>
          <input matInput name="documentCode" [(ngModel)]="documentCode" required />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Max Count</mat-label>
          <input matInput name="maxCount" type="number" [(ngModel)]="maxCount" />
        </mat-form-field>
        <mat-checkbox [(ngModel)]="mandatory" name="mandatory">Mandatory</mat-checkbox>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="cancel()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!serviceTypeId || !documentName || !documentCode" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
})
export class DocumentDialog {
  private readonly dialogRef = inject(MatDialogRef<DocumentDialog, CatalogDialogResult<Record<string, unknown>>>);
  protected readonly data: DocumentDialogData = inject(MAT_DIALOG_DATA);

  protected serviceTypeId = '';
  protected documentName = '';
  protected documentCode = '';
  protected mandatory = false;
  protected maxCount: number | null = 1;

  constructor() {
    const d = this.data.doc;
    if (d) {
      this.serviceTypeId = d.serviceTypeId;
      this.documentName = d.documentName;
      this.documentCode = d.documentCode;
      this.mandatory = d.mandatory ?? false;
      this.maxCount = d.maxCount ?? 1;
    } else if (this.data.types.length) {
      this.serviceTypeId = this.data.types[0].id;
    }
  }

  save(): void {
    this.dialogRef.close({
      save: true,
      data: {
        serviceTypeId: this.serviceTypeId,
        documentName: this.documentName.trim(),
        documentCode: this.documentCode.toUpperCase().trim(),
        mandatory: this.mandatory,
        maxCount: this.maxCount ?? 1,
      },
    });
  }
  cancel(): void {
    this.dialogRef.close({ save: false, data: {} });
  }
}

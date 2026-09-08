import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { PageHeader } from '../../shared/components/page-header/page-header';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import {
  PublicServiceCategory,
  PublicServiceDefinition,
  PublicOrganization,
  PublicServiceType,
  PublicServiceDocument,
  ProcessDeployment,
} from '../../core/models/service-catalog.model';

import {
  OrganizationDialog,
  CategoryDialog,
  ServiceDialog,
  DocumentDialog,
  ServiceDialogResult,
} from './service-catalog.dialogs';

import { Observable, of, map } from 'rxjs';

interface Loadable<T> {
  data: T[];
  loading: boolean;
  error: string | null;
}

interface ServiceRow {
  service: PublicServiceDefinition;
  type: PublicServiceType | null;
  categoryName: string;
  orgName: string;
  serviceName: string;
  typeLabel: string;
}

type ServiceResult = Loadable<ServiceRow>;

@Component({
  selector: 'app-service-catalog-page',
  imports: [
    FormsModule,
    MatTabsModule,
    MatCardModule,
    MatTableModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatDialogModule,
    MatSnackBarModule,
    PageHeader,
  ],
  templateUrl: './service-catalog.html',
  styleUrls: ['./service-catalog.scss'],
})
export class ServiceCatalogPage implements OnInit {
  protected readonly catalog = inject(ServiceCatalogService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected selectedIndex = signal(0);

  protected readonly organizations = signal<Loadable<PublicOrganization>>({ data: [], loading: false, error: null });
  protected readonly categories = signal<Loadable<PublicServiceCategory>>({ data: [], loading: false, error: null });
  protected readonly serviceRows = signal<ServiceResult>({ data: [], loading: false, error: null });
  protected readonly documents = signal<Loadable<PublicServiceDocument>>({ data: [], loading: false, error: null });
  protected readonly processes = signal<Loadable<ProcessDeployment>>({ data: [], loading: false, error: null });

  protected readonly organizationColumns = ['code', 'name', 'description', 'active', 'actions'];
  protected readonly serviceColumns = ['category', 'organization', 'service', 'type', 'cost', 'days', 'status', 'actions'];
  protected readonly documentColumns = ['documentCode', 'documentName', 'mandatory', 'maxCount', 'actions'];

  ngOnInit(): void {
    this.loadOrganizations();
    this.loadProcesses();
  }

  private messageOf(err: unknown): string {
    if (typeof err === 'object' && err && 'status' in err && (err as { status: number }).status === 0) {
      return 'Cannot reach the service. Is the backend running?';
    }
    if (typeof err === 'object' && err && 'error' in err) {
      const e = (err as { error: { message?: string; error?: string } }).error;
      return e?.message || e?.error || 'Request failed';
    }
    return 'Request failed';
  }

  private notify(okMsg: string): void {
    this.snackBar.open(okMsg, 'Close', { duration: 3000 });
  }

  private categoryName(categoryId: string): string {
    const c = this.categories().data.find((cat) => cat.id === categoryId);
    return c ? c.name : '—';
  }

  // ---- loaders ----
  loadOrganizations(): void {
    this.organizations.set({ ...this.organizations(), loading: true, error: null });
    this.catalog.listOrganizations().subscribe({
      next: (data) => this.organizations.set({ data, loading: false, error: null }),
      error: (err) => this.organizations.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  loadServiceRows(): void {
    this.serviceRows.set({ ...this.serviceRows(), loading: true, error: null });
    this.catalog.listCategories().subscribe({
      next: (cats) => {
        this.categories.set({ data: cats, loading: false, error: null });
        this.fetchServiceRows(cats);
      },
      error: (err) => {
        this.serviceRows.set({ data: [], loading: false, error: this.messageOf(err) });
      },
    });
  }

  private fetchServiceRows(cats: PublicServiceCategory[]): void {
    this.catalog.listOrganizations().subscribe({
      next: (orgs) => {
        this.organizations.set({ data: orgs, loading: false, error: null });
        this.catalog.listServices().subscribe({
          next: (services) => {
            this.catalog.listServiceTypes().subscribe({
              next: (types) => {
                this.serviceRows.set({
                  data: this.buildServiceRows(services, types, cats, orgs),
                  loading: false,
                  error: null,
                });
              },
              error: (err) => {
                this.serviceRows.set({ data: [], loading: false, error: this.messageOf(err) });
              },
            });
          },
          error: (err) => {
            this.serviceRows.set({ data: [], loading: false, error: this.messageOf(err) });
          },
        });
      },
      error: (err) => {
        this.serviceRows.set({ data: [], loading: false, error: this.messageOf(err) });
      },
    });
  }

  private buildServiceRows(services: PublicServiceDefinition[], types: PublicServiceType[], cats: PublicServiceCategory[], orgs: PublicOrganization[]): ServiceRow[] {
    const nameOf = (categoryId: string) => {
      const c = cats.find((x) => x.id === categoryId);
      return c ? c.name : '—';
    };
    const orgNameOf = (orgId: string) => {
      const o = orgs.find((x) => x.id === orgId);
      return o ? o.name : '—';
    };
    const typeOf = (serviceId: string) => types.filter((t) => t.serviceId === serviceId);
    const rows: ServiceRow[] = [];
    for (const service of services) {
      const svcTypes = typeOf(service.id);
      const orgName = orgNameOf(service.orgId);
      if (svcTypes.length === 0) {
        rows.push({
          service,
          type: null,
          categoryName: nameOf(service.categoryId),
          orgName,
          serviceName: service.name,
          typeLabel: '—',
        });
      } else {
        for (const type of svcTypes) {
          rows.push({
            service,
            type,
            categoryName: nameOf(service.categoryId),
            orgName,
            serviceName: service.name,
            typeLabel: type.displayName,
          });
        }
      }
    }
    rows.sort((a, b) =>
      a.categoryName.localeCompare(b.categoryName) ||
      a.orgName.localeCompare(b.orgName) ||
      a.serviceName.localeCompare(b.serviceName) ||
      a.typeLabel.localeCompare(b.typeLabel)
    );
    return rows;
  }

  loadDocuments(serviceTypeId?: string): void {
    this.documents.set({ ...this.documents(), loading: true, error: null });
    this.catalog.listDocuments(serviceTypeId).subscribe({
      next: (data) => this.documents.set({ data, loading: false, error: null }),
      error: (err) => this.documents.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  onTabChange(index: number): void {
    this.selectedIndex.set(index);
    if (index === 0) this.loadOrganizations();
    if (index === 1) this.loadServiceRows();
    if (index === 2) this.loadDocuments();
  }

  // ---- Process Deployments (for the service dialog process picker) ----
  loadProcesses(): void {
    this.processes.set({ ...this.processes(), loading: true, error: null });
    this.catalog.listProcesses().subscribe({
      next: (data) => this.processes.set({ data, loading: false, error: null }),
      error: (err) => this.processes.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  // ---- Organizations ----
  openOrganizationDialog(organization?: PublicOrganization): void {
    const ref = this.dialog.open(OrganizationDialog, {
      width: '460px',
      data: { organization: organization ?? null },
    });
    ref.afterClosed().subscribe((result) => {
      if (!result?.save) return;
      const req = result.data;
      const op = organization
        ? this.catalog.updateOrganization(organization.id, req)
        : this.catalog.createOrganization(req);
      op.subscribe({
        next: () => {
          this.notify(organization ? 'Organization updated.' : 'Organization created.');
          this.loadOrganizations();
        },
        error: (err) => this.notify(this.messageOf(err)),
      });
    });
  }

  deleteOrganization(organization: PublicOrganization): void {
    if (!confirm(`Delete organization "${organization.name}"?`)) return;
    this.catalog.deleteOrganization(organization.id).subscribe({
      next: () => {
        this.notify('Organization deleted.');
        this.loadOrganizations();
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }

  // ---- Services (one row per Service + Type) ----
  openServiceDialog(row?: ServiceRow): void {
    const categories = this.categories().data.map((c) => ({ id: c.id, code: c.code, name: c.name }));
    const orgs = this.organizations().data.map((o) => ({ id: o.id, code: o.code, name: o.name }));
    const types = row
      ? this.serviceRows().data
          .filter((r) => r.service.id === row.service.id)
          .map((r) => r.type)
          .filter((t): t is NonNullable<typeof t> => !!t)
      : [];
    const processOptions = this.processes().data.map((p) => ({
      bpmnProcessId: p.bpmnProcessId,
      version: p.version,
      deploymentStatus: p.deploymentStatus,
    }));
    const ref = this.dialog.open(ServiceDialog, {
      width: '600px',
      data: {
        service: row?.service ?? null,
        type: row?.type ?? null,
        categories,
        organizations: orgs,
        types,
        processes: processOptions,
      },
    });
    ref.afterClosed().subscribe((result) => {
      if (!result?.save) return;
      const d = result.data;
      this.persistService(row, d);
    });
  }

  private persistService(row: ServiceRow | undefined, d: ServiceDialogResult): void {
    const serviceReq = {
      categoryId: d.service.categoryId === '__new_category' ? '' : d.service.categoryId,
      orgId: d.service.orgId === '__new_org' ? '' : d.service.orgId,
      code: d.service.code,
      name: d.service.name,
      description: d.service.description || null,
      status: d.service.status ?? 'DRAFT',
      bpmnProcessId: d.service.bpmnProcessId || null,
      requiresDocuments: true,
      online: true,
    };

    const resolveOrganization = (): Observable<string> => {
      if (d.newOrganization) {
        return this.catalog.createOrganization(d.newOrganization).pipe(map((o) => o.id));
      }
      return of(serviceReq.orgId as string);
    };

    const resolveCategory = (): Observable<string> => {
      if (d.newCategory) {
        return this.catalog.createCategory(d.newCategory).pipe(map((c) => c.id));
      }
      return of(serviceReq.categoryId as string);
    };

    if (!row) {
      resolveOrganization().subscribe({
        next: (organizationId) => {
          resolveCategory().subscribe({
            next: (categoryId) => {
              this.catalog.createService({ ...serviceReq, orgId: organizationId, categoryId }).subscribe({
                next: (created) => {
                  if (d.newType) {
                    this.catalog.createServiceType({ serviceId: created.id, ...d.newType, active: true }).subscribe({
                      next: () => this.afterSave('Service created.'),
                      error: (err) => this.notify(this.messageOf(err)),
                    });
                  } else {
                    this.afterSave('Service created.');
                  }
                },
                error: (err) => this.notify(this.messageOf(err)),
              });
            },
            error: (err) => this.notify(this.messageOf(err)),
          });
        },
        error: (err) => this.notify(this.messageOf(err)),
      });
      return;
    }

    resolveOrganization().subscribe({
      next: (organizationId) => {
        resolveCategory().subscribe({
          next: (categoryId) => {
            this.catalog.updateService(row.service.id, { ...serviceReq, orgId: organizationId, categoryId }).subscribe({
              next: () => {
                if (d.newType) {
                  this.catalog.createServiceType({ serviceId: row.service.id, ...d.newType, active: true }).subscribe({
                    next: () => this.afterSave('Service updated.'),
                    error: (err) => this.notify(this.messageOf(err)),
                  });
                } else {
                  this.afterSave('Service updated.');
                }
              },
              error: (err) => this.notify(this.messageOf(err)),
            });
          },
          error: (err) => this.notify(this.messageOf(err)),
        });
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }

  private afterSave(msg: string): void {
    this.notify(msg);
    this.loadServiceRows();
  }

  deleteServiceRow(row: ServiceRow): void {
    const typeCount = this.serviceRows().data.filter((r) => r.service.id === row.service.id).length;
    const target = row.type
      ? `service "${row.serviceName}" type "${row.typeLabel}"`
      : `service "${row.serviceName}"`;
    if (!confirm(`Delete ${target}?`)) return;
    if (row.type && typeCount > 1) {
      this.catalog.deleteServiceType(row.type.id).subscribe({
        next: () => {
          this.notify('Service type deleted.');
          this.loadServiceRows();
        },
        error: (err) => this.notify(this.messageOf(err)),
      });
      return;
    }
    if (row.type) {
      this.catalog.deleteServiceType(row.type.id).subscribe({
        next: () => this.deleteServiceOnly(row.service),
        error: (err) => this.notify(this.messageOf(err)),
      });
      return;
    }
    this.deleteServiceOnly(row.service);
  }

  private deleteServiceOnly(service: PublicServiceDefinition): void {
    this.catalog.deleteService(service.id).subscribe({
      next: () => {
        this.notify('Service deleted.');
        this.loadServiceRows();
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }

  // ---- Documents ----
  protected serviceTypeOptions(): { id: string; typeCode: string; displayName: string }[] {
    const opts: { id: string; typeCode: string; displayName: string }[] = [];
    for (const row of this.serviceRows().data) {
      if (row.type) {
        opts.push({
          id: row.type.id,
          typeCode: row.type.typeCode,
          displayName: `${row.serviceName} — ${row.type.displayName}`,
        });
      }
    }
    return opts;
  }

  openDocumentDialog(doc?: PublicServiceDocument): void {
    const types = this.serviceTypeOptions();
    const ref = this.dialog.open(DocumentDialog, {
      width: '460px',
      data: { doc: doc ?? null, types },
    });
    ref.afterClosed().subscribe((result) => {
      if (!result?.save) return;
      const req = result.data;
      const op = doc
        ? this.catalog.updateDocument(doc.id, req)
        : this.catalog.createDocument(req);
      op.subscribe({
        next: () => {
          this.notify(doc ? 'Document updated.' : 'Document created.');
          this.loadDocuments();
        },
        error: (err) => this.notify(this.messageOf(err)),
      });
    });
  }

  deleteDocument(doc: PublicServiceDocument): void {
    if (!confirm(`Delete document "${doc.documentName}"?`)) return;
    this.catalog.deleteDocument(doc.id).subscribe({
      next: () => {
        this.notify('Document deleted.');
        this.loadDocuments();
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }
}

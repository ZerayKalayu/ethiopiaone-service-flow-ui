import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatOptionModule } from '@angular/material/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { PageHeader } from '../../shared/components/page-header/page-header';
import { ServiceCatalogService } from '../../core/services/service-catalog.service';
import {
  AdminAuditEntry,
  ProcessDeployment,
  PublicServiceDefinition,
  ServiceBinding,
} from '../../core/models/service-catalog.model';

interface Loadable<T> {
  data: T[];
  loading: boolean;
  error: string | null;
}

@Component({
  selector: 'app-process-management-page',
  imports: [
    FormsModule,
    DatePipe,
    MatCardModule,
    MatTableModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatOptionModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatSnackBarModule,
    PageHeader,
  ],
  templateUrl: './process-management.html',
  styleUrls: ['./process-management.scss'],
})
export class ProcessManagementPage implements OnInit {
  protected readonly catalog = inject(ServiceCatalogService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly processes = signal<Loadable<ProcessDeployment>>({ data: [], loading: false, error: null });
  protected readonly bindings = signal<Loadable<ServiceBinding>>({ data: [], loading: false, error: null });
  protected readonly audit = signal<Loadable<AdminAuditEntry>>({ data: [], loading: false, error: null });
  protected readonly services = signal<PublicServiceDefinition[]>([]);

  protected readonly processColumns = ['process', 'version', 'tasks', 'status', 'actions'];
  protected readonly bindingColumns = ['service', 'process', 'status', 'actions'];
  protected readonly auditColumns = ['createdAt', 'actor', 'action', 'target', 'detail'];

  // Deploy form state
  protected selectedFile: File | null = null;
  protected selectedServiceId = '';
  protected isDeploying = signal(false);

  ngOnInit(): void {
    this.loadProcesses();
    this.loadBindings();
    this.loadServices();
    this.loadAudit();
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

  private notify(msg: string): void {
    this.snackBar.open(msg, 'Close', { duration: 3000 });
  }

  loadProcesses(): void {
    this.processes.set({ ...this.processes(), loading: true, error: null });
    this.catalog.listProcesses().subscribe({
      next: (data) => this.processes.set({ data, loading: false, error: null }),
      error: (err) => this.processes.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  loadBindings(): void {
    this.bindings.set({ ...this.bindings(), loading: true, error: null });
    this.catalog.listBindings().subscribe({
      next: (data) => this.bindings.set({ data, loading: false, error: null }),
      error: (err) => this.bindings.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  loadAudit(): void {
    this.audit.set({ ...this.audit(), loading: true, error: null });
    this.catalog.listAudit().subscribe({
      next: (data) => this.audit.set({ data, loading: false, error: null }),
      error: (err) => this.audit.set({ data: [], loading: false, error: this.messageOf(err) }),
    });
  }

  loadServices(): void {
    this.catalog.listServices().subscribe({
      next: (data) => this.services.set(data),
      error: () => this.services.set([]),
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file && !file.name.endsWith('.bpmn') && !file.name.endsWith('.xml') && !file.name.endsWith('.dmn')) {
      this.notify('Only .bpmn, .xml or .dmn files are supported');
      this.selectedFile = null;
      return;
    }
    this.selectedFile = file;
  }

  clearFile(): void {
    this.selectedFile = null;
  }

  deploy(): void {
    const file = this.selectedFile;
    if (!file) {
      this.notify('Select a process file to deploy.');
      return;
    }
    this.isDeploying.set(true);
    this.catalog.deployProcess(file, this.selectedServiceId || undefined).subscribe({
      next: (res) => {
        this.isDeploying.set(false);
        this.selectedFile = null;
        this.selectedServiceId = '';
        this.notify(`${res.bpmnProcessId} deployed as v${res.version}.`);
        this.loadProcesses();
        this.loadBindings();
        this.loadAudit();
      },
      error: (err) => {
        this.isDeploying.set(false);
        this.notify('Deployment failed: ' + this.messageOf(err));
      },
    });
  }

  updateProcessStatus(proc: ProcessDeployment, status: string): void {
    this.catalog.updateProcessStatus(proc.bpmnProcessId, status).subscribe({
      next: () => {
        this.notify(`Process status set to ${status}.`);
        this.loadProcesses();
        this.loadAudit();
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }

  updateBindingStatus(binding: ServiceBinding, status: string): void {
    this.catalog.updateBindingStatus(binding.id, status).subscribe({
      next: () => {
        this.notify(`Binding status set to ${status}.`);
        this.loadBindings();
        this.loadAudit();
      },
      error: (err) => this.notify(this.messageOf(err)),
    });
  }

  processStatusClass(status: string): string {
    if (status === 'ACTIVE') return 'pill pill--on';
    if (status === 'RETIRED') return 'pill pill--warn';
    return 'pill';
  }

  bindingStatusClass(status: string): string {
    if (status === 'ACTIVE') return 'pill pill--on';
    if (status === 'INACTIVE') return 'pill pill--warn';
    return 'pill';
  }
}

import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { environment } from '../../../environments/environment';

interface DeployedProcess {
  id: string;
  bpmnProcessId: string;
  processDefinitionKey: number;
  version: number;
  resourceName: string;
  deployedAt: string;
}

@Component({
  selector: 'app-deploy-page',
  imports: [
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatSnackBarModule,
  ],
  templateUrl: './deploy.html',
  styleUrls: ['./deploy.scss'],
})
export class DeployPage {
  private readonly http = inject(HttpClient);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly isDeploying = signal(false);
  protected readonly isDragOver = signal(false);
  protected readonly deployedProcesses = signal<DeployedProcess[]>([]);
  protected readonly selectedFile = signal<File | null>(null);

  constructor() {
    this.loadDefinitions();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.selectFile(files[0]);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectFile(input.files[0]);
    }
  }

  private selectFile(file: File): void {
    if (!file.name.endsWith('.bpmn') && !file.name.endsWith('.xml')) {
      this.snackBar.open('Only .bpmn or .xml files are supported', 'Dismiss', {
        duration: 4000,
      });
      return;
    }
    this.selectedFile.set(file);
  }

  deploy(): void {
    const file = this.selectedFile();
    if (!file) return;

    this.isDeploying.set(true);
    const formData = new FormData();
    formData.append('file', file, file.name);

    this.http
      .post<DeployedProcess>(`${environment.apiUrl}/workflows/definitions/deploy`, formData)
      .subscribe({
        next: (result) => {
          this.isDeploying.set(false);
          this.selectedFile.set(null);
          const existing = this.deployedProcesses().find(
            (d) => d.processDefinitionKey === result.processDefinitionKey,
          );
          if (existing) {
            this.snackBar.open(
              `${result.bpmnProcessId} is already deployed as v${result.version}. No changes detected in the BPMN.`,
              'OK',
              { duration: 6000 },
            );
          } else {
            this.snackBar.open(
              `Deployed ${result.bpmnProcessId} v${result.version} successfully`,
              'OK',
              { duration: 5000 },
            );
          }
          this.loadDefinitions();
        },
        error: (err) => {
          this.isDeploying.set(false);
          const msg = err.error?.message || err.message || 'Deployment failed';
          this.snackBar.open(`Deployment failed: ${msg}`, 'Dismiss', { duration: 6000 });
        },
      });
  }

  clearFile(): void {
    this.selectedFile.set(null);
  }

  private loadDefinitions(): void {
    this.http
      .get<DeployedProcess[]>(`${environment.apiUrl}/workflows/definitions`)
      .subscribe({
        next: (defs) => this.deployedProcesses.set(defs),
        error: () => {},
      });
  }
}

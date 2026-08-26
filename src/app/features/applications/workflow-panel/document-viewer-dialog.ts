import { Component, inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export interface DocumentViewerData {
  id: string;
  fileName: string;
  contentType: string;
  objectName: string;
  bucketName: string;
}

@Component({
  selector: 'app-document-viewer-dialog',
  imports: [MatDialogModule, MatIconModule, MatButtonModule],
  template: `
    <div class="viewer-header">
      <h2 mat-dialog-title>
        <mat-icon>description</mat-icon>
        {{ data.fileName }}
      </h2>
      <button mat-icon-button mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </div>

    <mat-dialog-content class="viewer-content">
      @if (error) {
        <div class="viewer-error">
          <mat-icon color="warn">error_outline</mat-icon>
          <p>{{ error }}</p>
        </div>
      } @else if (isPdf) {
        <iframe [src]="safeUrl" class="viewer-iframe"></iframe>
      } @else if (isImage) {
        <img [src]="safeUrl" class="viewer-image" [alt]="data.fileName" />
      } @else {
        <div class="viewer-unsupported">
          <mat-icon>preview</mat-icon>
          <p>Preview not available for this file type.</p>
          <p class="viewer-unsupported__type">{{ data.contentType }}</p>
        </div>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <a mat-stroked-button [href]="rawUrl" [download]="data.fileName" target="_blank">
        <mat-icon>download</mat-icon>
        Download
      </a>
      <button mat-flat-button color="primary" mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .viewer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 24px 0;
    }

    h2[mat-dialog-title] {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 16px;
      font-weight: 600;
    }

    .viewer-content {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 500px;
      max-height: 80vh;
      padding: 16px 24px;
    }

    .viewer-iframe {
      width: 100%;
      height: 70vh;
      min-height: 500px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 8px;
    }

    .viewer-image {
      max-width: 100%;
      max-height: 70vh;
      border-radius: 8px;
      object-fit: contain;
    }

    .viewer-error,
    .viewer-unsupported {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      color: var(--mat-sys-on-surface-variant);
      padding: 48px;

      mat-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        opacity: 0.5;
      }

      p {
        margin: 0;
      }
    }

    .viewer-unsupported__type {
      font-size: 12px;
      opacity: 0.6;
      font-family: monospace;
    }

    mat-dialog-actions {
      padding: 8px 24px 16px;
    }
  `,
})
export class DocumentViewerDialog implements OnInit {
  private readonly sanitizer = inject(DomSanitizer);
  readonly data = inject<DocumentViewerData>(MAT_DIALOG_DATA);

  error = '';
  safeUrl: SafeResourceUrl | null = null;
  rawUrl = '';

  get isPdf(): boolean {
    return this.data.contentType?.includes('pdf') ?? false;
  }

  get isImage(): boolean {
    return this.data.contentType?.startsWith('image/') ?? false;
  }

  ngOnInit(): void {
    const bucket = this.data.bucketName || 'citizen-docs';
    this.rawUrl = `http://localhost:9000/${bucket}/${this.data.objectName}`;
    this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.rawUrl);
  }
}

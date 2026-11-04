import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { MultiFileFileMeta } from '../../core/models/multi-file.model';
import { MultiFileUploadService } from '../../core/services/multi-file-upload.service';

/** Defaults mirrored from the backend's `MultiFileLimits`. */
const DEFAULT_MAX_FILES = 10;
const DEFAULT_MAX_FILE_SIZE_MB = 10;
const DEFAULT_MAX_TOTAL_SIZE_MB = 20;

/**
 * Uploader for one `multiple: true` file field of the citizen form.
 *
 * <p>form-js has no multi-file control, so `EthioFormComponent` strips the
 * filepicker out of the rendered document and the apply page renders this in
 * its place. Files are uploaded as soon as they are picked (one request per
 * batch, carrying every file for this field) and the resulting metadata is
 * emitted so the page can put it in the submit payload.</p>
 */
@Component({
  selector: 'app-multi-file-upload-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './multi-file-upload-field.component.html',
  styleUrl: './multi-file-upload-field.component.scss',
})
export class MultiFileUploadFieldComponent implements OnInit, OnChanges {
  private readonly uploads = inject(MultiFileUploadService);
  private readonly snackBar = inject(MatSnackBar);

  /** Client-generated application UUID the files are attached to. */
  @Input({ required: true }) submissionId!: string;
  /** Schema field key. */
  @Input({ required: true }) fieldKey!: string;
  /** Human-readable field label. */
  @Input() fieldLabel = '';
  @Input() set multiple(val: boolean | undefined | null) {
    this._multiple.set(val !== false);
  }
  private readonly _multiple = signal(true);
  protected readonly isMultiple = computed(() => this._multiple());
  /** Comma-separated `accept` list from the schema. */
  @Input() accept: string | null = null;
  @Input() maxFiles: number | null = null;
  @Input() maxFileSizeMb: number | null = null;
  @Input() maxTotalSizeMb: number | null = null;
  /** Review/screen mode: list what is attached, upload nothing. */
  @Input() readOnly = false;

  /** Emits the full current list whenever it changes. */
  @Output() filesChanged = new EventEmitter<MultiFileFileMeta[]>();

  protected readonly files = signal<MultiFileFileMeta[]>([]);
  protected readonly uploading = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dragOver = signal(false);
  protected readonly fileErrors = signal<Map<string, string[]>>(new Map());

  protected readonly effectiveMaxFiles = computed(() => this.maxFiles ?? DEFAULT_MAX_FILES);
  protected readonly effectiveMaxFileSizeMb = computed(
    () => this.maxFileSizeMb ?? DEFAULT_MAX_FILE_SIZE_MB,
  );
  protected readonly effectiveMaxTotalSizeMb = computed(
    () => this.maxTotalSizeMb ?? DEFAULT_MAX_TOTAL_SIZE_MB,
  );
  protected readonly totalBytes = computed(() =>
    this.files().reduce((sum, file) => sum + (file.sizeBytes ?? 0), 0),
  );
  protected readonly atLimit = computed(() => this.files().length >= this.effectiveMaxFiles());
  protected readonly hint = computed(() => {
    const parts = [`up to ${this.effectiveMaxFiles()} file(s)`];
    parts.push(`max ${this.effectiveMaxFileSizeMb()} MB each`);
    parts.push(`${this.effectiveMaxTotalSizeMb()} MB in total`);
    if (this.accept) {
      parts.push(`accepted: ${this.accept}`);
    }
    return parts.join(' · ');
  });

  ngOnInit(): void {
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // The page regenerates the application UUID when the service/type changes,
    // so the attached-file list has to be reloaded for the new submission.
    if (changes['submissionId'] && !changes['submissionId'].isFirstChange()) {
      this.files.set([]);
      this.load();
    }
  }

  /** Fetch what is already attached (a reload or a back navigation). */
  private load(): void {
    if (!this.submissionId || !this.fieldKey) {
      return;
    }
    this.loading.set(true);
    this.uploads.listFiles(this.submissionId, this.fieldKey).subscribe({
      next: (files) => {
        this.files.set(files);
        this.loading.set(false);
        this.filesChanged.emit(files);
      },
      error: (err: Error) => {
        this.loading.set(false);
        // A failure to list is not worth a toast on first load: the citizen can
        // still upload, and the upload error path reports real problems.
        console.warn('Could not load attached files:', err.message);
      },
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    // Reset so the same file can be picked again after being removed.
    input.value = '';
    this.uploadPickedFiles(picked);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const picked = Array.from(event.dataTransfer?.files ?? []);
    this.uploadPickedFiles(picked);
  }

  private uploadPickedFiles(picked: File[]): void {
    if (picked.length === 0) {
      return;
    }

    const accepted = this.accept ? this.accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) : [];
    const maxPerFile = this.effectiveMaxFileSizeMb() * 1024 * 1024;
    const maxTotal = this.effectiveMaxTotalSizeMb() * 1024 * 1024;

    const room = this.effectiveMaxFiles() - this.files().length;
    if (picked.length > room) {
      this.fail(
        `This field allows ${this.effectiveMaxFiles()} file(s) and ${this.files().length} are already attached; pick at most ${Math.max(room, 0)} more.`,
      );
      return;
    }

    for (const file of picked) {
      if (file.size === 0) {
        this.fail(`"${file.name}" is empty.`);
        return;
      }
      if (file.size > maxPerFile) {
        this.fail(`"${file.name}" is larger than ${this.effectiveMaxFileSizeMb()} MB.`);
        return;
      }
      if (!this.typeAccepted(file, accepted)) {
        this.fail(`"${file.name}" is not an accepted file type${this.accept ? ` (${this.accept})` : ''}.`);
        return;
      }
    }

    const incoming = picked.reduce((sum, file) => sum + file.size, 0);
    if (this.totalBytes() + incoming > maxTotal) {
      this.fail(`The attachments for this field would exceed ${this.effectiveMaxTotalSizeMb()} MB in total.`);
      return;
    }

    this.error.set(null);
    this.fileErrors.set(new Map());
    this.uploading.set(true);
    this.uploads
      .uploadFiles(this.submissionId, this.fieldKey, picked, {
        maxFiles: this.maxFiles,
        maxFileSizeMb: this.maxFileSizeMb,
        maxTotalSizeMb: this.maxTotalSizeMb,
        accept: this.accept,
      })
      .subscribe({
        next: (uploaded) => {
          this.uploading.set(false);
          const merged = [...this.files(), ...uploaded];
          this.files.set(merged);
          this.filesChanged.emit(merged);
          this.snackBar.open(
            `${uploaded.length} file(s) attached to ${this.fieldLabel || this.fieldKey}.`,
            'Close',
            { duration: 3000 },
          );
        },
        error: (err: Error) => {
          this.uploading.set(false);
          const perFileErrors = (err as { perFileErrors?: Array<{ fileName: string; error: string }> }).perFileErrors;
          if (perFileErrors && perFileErrors.length > 0) {
            const map = new Map<string, string[]>();
            for (const e of perFileErrors) {
              const existing = map.get(e.fileName) ?? [];
              map.set(e.fileName, [...existing, e.error]);
            }
            this.fileErrors.set(map);
            this.fail(`${perFileErrors.length} file(s) rejected. See below for details.`);
          } else {
            this.fail(err.message);
          }
        },
      });
  }

  protected remove(file: MultiFileFileMeta): void {
    if (this.readOnly) {
      return;
    }
    this.uploads.deleteFile(this.submissionId, file.id).subscribe({
      next: () => {
        const remaining = this.files().filter((candidate) => candidate.id !== file.id);
        this.files.set(remaining);
        this.filesChanged.emit(remaining);
      },
      error: (err: Error) => this.fail(err.message),
    });
  }

  protected humanSize(bytes: number | null | undefined): string {
    if (!bytes) {
      return '0 KB';
    }
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private typeAccepted(file: File, accepted: string[]): boolean {
    if (accepted.length === 0) {
      return true;
    }
    const type = (file.type || '').toLowerCase();
    const name = file.name.toLowerCase();
    return accepted.some((rule) => {
      if (rule === '*/*' || rule === type) {
        return true;
      }
      if (rule.startsWith('.')) {
        return name.endsWith(rule);
      }
      if (rule.endsWith('/*')) {
        return type.startsWith(rule.slice(0, -1));
      }
      return false;
    });
  }

  private fail(message: string): void {
    this.error.set(message);
    this.snackBar.open(message, 'Close', { duration: 5000 });
  }
}

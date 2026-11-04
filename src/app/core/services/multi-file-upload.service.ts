import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ListMultiFileFileMetaResponse, MultiFileFileMeta } from '../models/multi-file.model';

/** Optional per-field limits the citizen form schema supplies. */
export interface MultiFileUploadLimits {
  maxFiles?: number | null;
  maxFileSizeMb?: number | null;
  maxTotalSizeMb?: number | null;
  accept?: string | null;
}

/**
 * HTTP layer for the multi-file upload API
 * (`/api/v2/submissions/{submissionId}/files`).
 *
 * <p>`submissionId` is the client-generated application UUID, so files can be
 * attached before the application row exists. The endpoint is JWT-protected and
 * the apply page sits behind the auth guard, so no extra auth handling is
 * needed here.</p>
 */
@Injectable({ providedIn: 'root' })
export class MultiFileUploadService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api/v2';

  /** POST the whole batch for one field; returns the stored metadata. */
  uploadFiles(
    submissionId: string,
    fieldKey: string,
    files: File[],
    limits: MultiFileUploadLimits = {}
  ): Observable<MultiFileFileMeta[]> {
    const formData = new FormData();
    formData.append('fieldKey', fieldKey);
    for (const file of files) {
      formData.append('files', file, file.name);
    }
    this.appendLimit(formData, 'maxFiles', limits.maxFiles);
    this.appendLimit(formData, 'maxFileSizeMb', limits.maxFileSizeMb);
    this.appendLimit(formData, 'maxTotalSizeMb', limits.maxTotalSizeMb);
    if (limits.accept) {
      formData.append('accept', limits.accept);
    }

    return this.http
      .post<MultiFileFileMeta[]>(`${this.apiBase}/submissions/${submissionId}/files`, formData)
      .pipe(catchError((error) => this.rethrow('upload the files', error)));
  }

  /** List every file of one field (or of the whole submission when omitted). */
  listFiles(submissionId: string, fieldKey?: string): Observable<MultiFileFileMeta[]> {
    const params = fieldKey ? { fieldKey } : undefined;
    return this.http
      .get<ListMultiFileFileMetaResponse>(`${this.apiBase}/submissions/${submissionId}/files`, { params })
      .pipe(
        map((response) => response?.files ?? []),
        catchError((error) => this.rethrow('list the files', error)),
      );
  }

  /** Remove one file from the upload ledger and from MinIO. */
  deleteFile(submissionId: string, fileId: string): Observable<void> {
    return this.http
      .delete<void>(`${this.apiBase}/submissions/${submissionId}/files/${fileId}`)
      .pipe(catchError((error) => this.rethrow('remove the file', error)));
  }

  private appendLimit(formData: FormData, name: string, value: number | null | undefined): void {
    if (value != null && value > 0) {
      formData.append(name, String(value));
    }
  }

  /**
   * Surfaces the backend's own message (the `MultiFileException` handler sends
   * `{ code, message }` with a meaningful status), because "file too large" or
   * "type not accepted" is exactly what the citizen needs to read.
   */
  private rethrow(action: string, error: unknown): Observable<never> {
    const httpError = error as HttpErrorResponse | undefined;
    const backendError = httpError?.error as {
      errors?: Array<{ fileName: string; error: string; code: string }>;
      message?: string;
    } | null;
    const perFileErrors = backendError?.errors ?? [];
    const message =
      backendError?.message ?? httpError?.message ??
      'Unknown error';
    const err = new Error(`Could not ${action}: ${message}`);
    (err as { perFileErrors?: Array<{ fileName: string; error: string; code: string }> }).perFileErrors =
      perFileErrors;
    return throwError(() => err);
  }
}

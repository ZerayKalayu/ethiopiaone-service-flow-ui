/**
 * One uploaded file as returned by
 * `POST|GET /api/v2/submissions/{submissionId}/files`.
 *
 * Field names mirror the backend `MultiFileFileMetaResponse`, which is shaped
 * for building an `uploadedDocuments` entry: `sizeBytes` -> `size`,
 * `mimeType` -> `contentType`, `downloadUrl` -> `storageUrl`,
 * `storedName` -> `objectName`.
 */
export interface MultiFileFileMeta {
  id: string;
  /** The form field this file is attached to. */
  fieldKey: string;
  originalName: string;
  /** MinIO object key. */
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256?: string;
  /** MinIO bucket holding the object. */
  bucketName: string;
  /** Browser-facing URL of the stored object. */
  downloadUrl: string;
}

/** `GET /api/v2/submissions/{submissionId}/files` envelope. */
export interface ListMultiFileFileMetaResponse {
  files: MultiFileFileMeta[];
}

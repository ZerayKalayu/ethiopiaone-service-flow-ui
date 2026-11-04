# Multi-File Upload API Contract

## Overview
Multi-file uploads for citizen application forms. One request carries all files for one form field. Files are validated, hashed (SHA-256 for duplicate detection), written to MinIO, and recorded in an upload ledger. The ledger is separate from `uploaded_documents` and only persists until the application is submitted.

---

## Endpoints

### 1. Upload Files
**POST** `/api/v2/submissions/{submissionId}/files`

**Request:**
- **Path params:** `submissionId` (UUID) - client-generated application UUID
- **Request part:** `fieldKey` (String) - the form field key
- **Request part:** `files` (multipart/form-data) - list of `MultipartFile`
- **Request params (optional):**
  - `maxFiles` (Integer) - max files per field
  - `maxFileSizeMb` (Integer) - max single file size in MB
  - `maxTotalSizeMb` (Integer) - max total size for the field (existing + new)
  - `accept` (String) - comma-separated MIME types or patterns (e.g. `image/*,application/pdf`)

**Authentication:** JWT-protected. `Authorization` header expected.

**Response:**
- **201 CREATED** - `List<MultiFileFileMetaResponse>`
  ```json
  {
    "timestamp": "2026-11-02T12:00:00Z",
    "applicationStatus": 201,
    "error": "CREATED",
    "code": "multi.file.uploaded",
    "message": "Files uploaded successfully",
    "data": [
      {
        "id": "uploaded-file-uuid",
        "fieldKey": "documents",
        "originalName": "application.pdf",
        "storedName": "applications/uuid/multi/doc/uuid--application.pdf",
        "mimeType": "application/pdf",
        "sizeBytes": 1048576,
        "checksumSha256": "abc123...",
        "bucket": "citizen-docs",
        "downloadUrl": "https://minio.example.com/citizen-docs/applications/uuid/multi/doc/uuid--application.pdf"
      }
    ]
  }
  ```

**Error Responses:**
| Error Code | HTTP Status | Condition |
|---|---|---|
| `multi.file.empty` | 400 | No file sent or multipart part is empty |
| `multi.file.invalid_field_key` | 400 | `fieldKey` is null or blank |
| `multi.file.too_many` | 400 | More files than `maxFiles` allows |
| `multi.file.too_large` | 413 | Single file exceeds `maxFileSizeBytes` |
| `multi.file.total_size_exceeded` | 413 | Total batch size exceeds `maxTotalSizeBytes` |
| `multi.file.invalid_type` | 415 | File MIME type/extension not in accepted list |
| `multi.file.duplicate` | 409 | Duplicate content (same SHA-256) in one batch |
| `multi.file.not_found` | 404 | File not found for this submission (on delete) |
| `multi.file.storage_failure` | 502 | MinIO write failed |

---

### 2. List Files
**GET** `/api/v2/submissions/{submissionId}/files`

**Request:**
- **Path params:** `submissionId` (UUID)
- **Query params (optional):** `fieldKey` (String) - filter by field key

**Authentication:** JWT-protected.

**Response:**
- **200 OK** - `ListMultiFileFileMetaResponse`
  ```json
  {
    "timestamp": "2026-11-02T12:00:00Z",
    "applicationStatus": 200,
    "error": "OK",
    "code": "multi.files.listed",
    "message": "Files listed successfully",
    "data": {
      "files": [
        {
          "id": "uploaded-file-uuid",
          "fieldKey": "documents",
          "originalName": "application.pdf",
          "storedName": "applications/uuid/multi/doc/uuid--application.pdf",
          "mimeType": "application/pdf",
          "sizeBytes": 1048576,
          "checksumSha256": "abc123...",
          "bucket": "citizen-docs",
          "downloadUrl": "https://minio.example.com/citizen-docs/applications/uuid/multi/doc/uuid--application.pdf"
        }
      ]
    }
  }
  ```

---

### 3. Delete File
**DELETE** `/api/v2/submissions/{submissionId}/files/{fileId}`

**Request:**
- **Path params:** `submissionId` (UUID), `fileId` (UUID)
- **Authentication:** JWT-protected.

**Response:**
- **204 NO CONTENT** - file removed from MinIO and ledger

**Error Responses:**
| Error Code | HTTP Status | Condition |
|---|---|---|
| `multi.file.not_found` | 404 | `fileId` not found or does not belong to this `submissionId` |

---

## Limits & Configuration

| Setting | Default | Hard Ceiling | Source |
|---|---|---|---|
| `maxFiles` per field | 10 | 20 | `MultiFileLimits.HARD_MAX_FILES` |
| `maxFileSize` per file | 10 MB | 25 MB | `MultiFileLimits.HARD_MAX_FILE_SIZE_MB` |
| `maxTotalSize` per field | 20 MB | 25 MB | `MultiFileLimits.HARD_MAX_TOTAL_SIZE_MB` |
| `nginx client_max_body_size` | - | 25 MB | infrastructure/edge-proxy/nginx.conf |
| `spring.multipart.max-request-size` | - | 25 MB | application.yaml |

**Important:** The edge proxy (`nginx.conf`) caps the raw request body at **25 MB**. The Spring `multipart.max-request-size` is also set to 25 MB. If a client sends >25 MB, nginx returns 413 Request Entity Too Large *before* the Spring multipart parser runs, so the app-level JSON error (`multi.file.too_large` / 413) never fires. The nginx error page is served instead. **The app-level check should always win** for a better user experience.

---

## File Type Checking

The current validator (`MultiFileUploadValidator.assertAcceptedType`) checks **two things**:

1. **MIME type** from `MultipartFile.getContentType()` (client-supplied header — **spoofable**)
2. **File extension** from the original filename (e.g. `.pdf`, `.jpg` — also spoofable)

**No actual content-byte inspection is performed.** A `.exe` renamed to `.pdf` would likely pass both checks if the client sends `Content-Type: application/pdf`. 

**Recommendation:** Add real content-type validation using Apache Tika (or similar) to inspect the actual file bytes against the allowlist MIME types. This would reject a `.exe` renamed to `.pdf`.

---

## Storage & Naming

- **MinIO bucket:** `citizen-docs` (configured in `MinioProperties`)
- **Object key pattern:** `applications/{submissionId}/multi/{fieldKey}/{uuid}-{sanitized-originalName}`
- **Sanitization:** Path segments (`\\/`) replaced with `_`; whitespace replaced with `_`; non-alphanumeric chars (except `.`, `_`, `-`) replaced with `_`; leading dots stripped.
- **Duplicate detection:** SHA-256 hash of the file bytes. If two files in the same batch have the same hash, the second is rejected with `multi.file.duplicate` (409).
- **Download URL:** `{publicEndpoint}/{bucket}/{storedName}` — same shape for single-file and multi-file presigned flows.

---

## Missing / Not Implemented

| Item | Priority | Notes |
|---|---|---|
| **Real content-type check (Tika)** | **High** | `.exe` renamed `.pdf` bypasses current checks |
| **nginx 25MB collision fix** | **High** | App-level 413 never reached if nginx clips first |
| **Owner-based access control on delete** | **Medium** | Current `deleteFile` only checks `submissionId` match, not owner |
| **Download endpoint** | **Medium** | No dedicated download endpoint; UI uses the `downloadUrl` from the response |
| **Cleanup of orphaned files** | **Low** | No scheduled task to remove files never attached to a submission |
| **Application layer import from `infrastructure.web.exception`** | **Low** | hexagonal violation — `MultiFileUploadService` imports `MultiFileErrorCode` / `MultiFileException` from infrastructure |
| **Content-type bytes inspection** | **High** | Only extension + header checked, not actual file contents |

---

## Verification

- Local `npx ng build --configuration development` is clean (only pre-existing Sass `darken()` warnings).
- Build + container restart (`docker compose build serviceflow-ui && docker compose up -d serviceflow-ui`) completes without errors.
- In-container markers confirmed: served chunk contains expected strings, no `Engine: Malam` or `engine-chip` markers present live.
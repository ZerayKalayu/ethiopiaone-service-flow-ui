# Document Viewing — Implementation Plan

## 1. The Problem

Currently, document handling in `ethiopiaone-integration-service` is half-working:

- Documents upload to MinIO fine (JSONB in `citizen_application.uploaded_documents`)
- But `ManageDocumentService` only handles the **first document** per application (`.getFirst()`)
- `storageUrl` stores **pre-signed URLs** that expire in 1 hour — after that, metadata is useless
- The only "view" in Angular is `window.open(blobUrl, '_blank')` — opens a new tab, no inline viewer
- `application-docker.yml` has MinIO config **nested under `spring:`** — Docker can't connect to MinIO at all
- `CitizenApplicationDocumentController.java` is an **empty stub** (4 lines)
- Deleting a document **deletes the entire application** (destructive delete)
- No relationship between a document and a specific workflow task/application stage

## 2. The Goal

Port the clean `minio-demo` architecture into `ethiopiaone-integration-service`:

- **PostgreSQL table** `uploaded_documents` (id, applicationId, originalFilename, contentType, size, bucketName, **objectName**, storageUrl, uploadedAt) — stable metadata, no expiring URLs
- **Backend streaming** — Angular calls `GET /documents/{id}/download`, backend fetches from MinIO and streams back
- **Embedded viewer** in Angular — PDF renders inline (`<iframe>` / `<embed>`), images render as `<img>`, opened in a modal/dialog
- Documents linked to specific applications, downloadable per-document (not just the first one)

## 3. Database Changes

| Change | Detail |
|---|---|
| **New migration V21** | Create `uploaded_documents` table (id, application_id, original_filename, content_type, size, bucket_name, object_name, storage_url, uploaded_at) |
| **Data migration** | Extract existing JSONB documents from `citizen_application.uploaded_documents` into the new `uploaded_documents` table |
| **FK relationship** | `uploaded_documents.application_id → citizen_application.id` |
| **Remove JSONB column** | Eventually drop `uploaded_documents` JSONB from `citizen_application` (or keep for backward compat) |

## 4. Backend Changes

| Change | Detail |
|---|---|
| **Fix `application-docker.yml`** | Move MinIO config out from under `spring:` to top-level |
| **New entity** `UploadedDocument` | JPA entity mapping the new table (reference: minio-demo's `UploadedDocument.java`) |
| **New repository** `UploadedDocumentRepository` | JPA repo with `findByApplicationId(UUID)` |
| **Rewrite `ManageDocumentService`** | Port from minio-demo: upload with `objectName = UUID-filename`, download by `id` (not `.getFirst()`), delete by `id` (just the doc, not the application) |
| **Rewrite `MinioStorageService`** | Simplify: `upload(file, objectName)`, `download(objectName)`, `delete(objectName)` — remove pre-signed URL generation |
| **Fill `CitizenApplicationDocumentController`** | `POST /upload`, `GET /{id}`, `GET /application/{appId}`, `GET /{id}/download`, `DELETE /{id}` |
| **Fix existing upload flow** | When `CitizenApplicationController` receives uploaded documents, save to `uploaded_documents` table (not just JSONB) |
| **Update `CitizenApplicationController`** | Fix `GET /documents/{appId}` to query `UploadedDocumentRepository` (all docs, not just first). Fix `GET /{appId}/download` similarly. Fix `DELETE` to only remove the doc. |

## 5. Frontend Changes

| Change | Detail |
|---|---|
| **New component** `DocumentViewerDialog` | Angular Material dialog with `<iframe>` / `<embed>` / `<img>` based on `contentType` — displays document inline |
| **New service method** `downloadDocument(id)` | Already exists but needs updating — return URL, not blob |
| **Update review page** | Replace `window.open()` with `DocumentViewerDialog.open()` — inline preview |
| **Add to workflow panel** | Show attached documents in the workflow panel so any role (receptionist, reviewer, etc.) can view them |

## 6. Implementation Order

| Step | What | Depends On |
|---|---|---|
| **A** | Fix `application-docker.yml` MinIO indentation bug | Nothing |
| **B** | Create `UploadedDocument` entity + repository + V21 migration | Nothing |
| **C** | Data migration: extract JSONB → `uploaded_documents` table | B |
| **D** | Rewrite `MinioStorageService` (simplify to upload/download/delete by objectName) | Nothing |
| **E** | Rewrite `ManageDocumentService` (port from minio-demo) | B, D |
| **F** | Fill `CitizenApplicationDocumentController` (CRUD endpoints) | E |
| **G** | Update `CitizenApplicationController` to use new document flow | F |
| **H** | `DocumentViewerDialog` in Angular | Nothing (parallel with B-G) |
| **I** | Update review page + workflow panel to use inline viewer | H, F |
| **J** | Test end-to-end: upload → list → view inline | All above |

## 7. Time Estimate

| Scope | Estimate |
|---|---|
| Steps A-D (fix config, entity, migration, simplify MinIO service) | ~30 min |
| Steps E-G (services, controller, update upload flow) | ~45 min |
| Steps H-I (Angular dialog + integration) | ~30 min |
| Step J (testing + deploy + verify) | ~15 min |
| **Total** | **~2 hours** |

---

## Reference Project

`E:\projects\minio-demo` — use as reference for:
- `entity/UploadedDocument.java` — JPA entity shape
- `repository/UploadedDocumentRepository.java` — JPA repo
- `service/MinioService.java` — upload/download/delete
- `service/ManageDocumentService.java` — orchestration
- `controller/FileController.java` — endpoint structure
- `config/CorsConfig.java` — CORS pattern

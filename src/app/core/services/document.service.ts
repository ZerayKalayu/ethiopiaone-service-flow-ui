import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UploadedDocument {
  id: string;
  applicationId: string;
  originalFileName: string;
  contentType: string;
  size: number;
  bucketName: string;
  objectName: string;
  storageUrl: string;
  uploadedAt: string;
}

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/documents`;

  getDocumentsByApplicationNumber(applicationNumber: string): Observable<UploadedDocument[]> {
    return this.http.get<UploadedDocument[]>(`${this.apiUrl}/by-application-number/${applicationNumber}`);
  }

  getDocumentsByApplication(applicationId: string): Observable<UploadedDocument[]> {
    return this.http.get<UploadedDocument[]>(`${this.apiUrl}/application/${applicationId}`);
  }

  getDocument(id: string): Observable<UploadedDocument> {
    return this.http.get<UploadedDocument>(`${this.apiUrl}/${id}`);
  }

  getDownloadUrl(id: string): string {
    return `${this.apiUrl}/${id}/download`;
  }

  deleteDocument(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}

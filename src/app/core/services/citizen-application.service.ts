import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  ApplicationDetailsResponse,
  ApplicationSubmittedResponse,
  CitizenApplicationStatus,
  PagedResponse,
  PresignedUploadRequest,
  PresignedUploadResponse,
  ReviewDecisionRequest,
  SubmitCitizenApplicationRequest,
} from '../models/citizen-application.model';

@Injectable({
  providedIn: 'root',
})
export class CitizenApplicationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/citizen-applications`;

  getApplicationStatus(referenceNumber: string): Observable<CitizenApplicationStatus> {
    return this.http.get<CitizenApplicationStatus>(`${this.apiUrl}/status/${referenceNumber}`);
  }

  getApplications(page = 0, size = 10): Observable<PagedResponse> {
    return this.http.get<PagedResponse>(`${this.apiUrl}?page=${page}&size=${size}`);
  }

  getApplication(referenceNumber: string): Observable<ApplicationDetailsResponse> {
    return this.http.get<ApplicationDetailsResponse>(`${this.apiUrl}/application/${referenceNumber}`);
  }

  submitApplication(req: SubmitCitizenApplicationRequest): Observable<ApplicationSubmittedResponse> {
    return this.http.post<ApplicationSubmittedResponse>(`${this.apiUrl}/submit`, req);
  }

  approveApplicationStatus(
    referenceNumber: string,
    request: ReviewDecisionRequest
  ): Observable<CitizenApplicationStatus> {
    return this.http.put<CitizenApplicationStatus>(
      `${this.apiUrl}/${referenceNumber}/approve`,
      request
    );
  }

  rejectApplicationStatus(
    referenceNumber: string,
    request: ReviewDecisionRequest
  ): Observable<CitizenApplicationStatus> {
    return this.http.put<CitizenApplicationStatus>(
      `${this.apiUrl}/${referenceNumber}/reject`,
      request
    );
  }

  downloadDocument(applicationId: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${applicationId}/download`, {
      responseType: 'blob',
    });
  }

  getPresignedUploadUrl(req: PresignedUploadRequest): Observable<PresignedUploadResponse> {
    return this.http.post<PresignedUploadResponse>(`${this.apiUrl}/upload-url`, req);
  }
}

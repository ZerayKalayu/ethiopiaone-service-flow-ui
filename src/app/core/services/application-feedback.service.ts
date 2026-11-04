import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApplicationComment, InfoRequest, InfoRequestItem } from '../models/feedback.model';

@Injectable({ providedIn: 'root' })
export class ApplicationFeedbackService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api/applications';

  addComment(applicationId: string, body: string, visibility: string = 'INTERNAL'): Observable<ApplicationComment> {
    return this.http.post<ApplicationComment>(`${this.apiBase}/${applicationId}/comments`, { body, visibility, type: 'COMMENT' });
  }

  createInfoRequest(applicationId: string, items: any[], dueDate?: string | null, taskId?: string | null): Observable<InfoRequest> {
    const params: any = {};
    if (taskId) params.taskId = taskId;
    return this.http.post<InfoRequest>(`${this.apiBase}/${applicationId}/info-requests`, { items, dueDate }, { params });
  }

  listComments(applicationId: string, citizenView = false): Observable<ApplicationComment[]> {
    return this.http.get<ApplicationComment[]>(`${this.apiBase}/${applicationId}/comments`, { params: { citizenView: citizenView.toString() } });
  }

  listInfoRequests(applicationId: string): Observable<InfoRequest[]> {
    return this.http.get<InfoRequest[]>(`${this.apiBase}/${applicationId}/info-requests`);
  }

  respondItem(applicationId: string, requestId: string, itemId: string, submissionFileIds: string[]): Observable<InfoRequestItem> {
    return this.http.post<InfoRequestItem>(`${this.apiBase}/${applicationId}/info-requests/${requestId}/items/${itemId}/respond`, { submissionFileIds });
  }

  resubmit(applicationId: string, comment?: string): Observable<any> {
    return this.http.post(`${this.apiBase}/${applicationId}/resubmit`, { comment: comment || '' });
  }
}

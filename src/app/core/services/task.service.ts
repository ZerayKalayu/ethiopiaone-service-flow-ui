import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  TaskClaimRequest,
  TaskCompleteRequest,
  WorkflowTaskDetail,
  WorkflowTaskWorklistItem,
} from '../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/workflows/tasks`;

  getWorklist(assignee?: string, applicationNumber?: string, username?: string): Observable<WorkflowTaskWorklistItem[]> {
    let params = new HttpParams();
    if (assignee) params = params.set('assignee', assignee);
    if (applicationNumber) params = params.set('applicationNumber', applicationNumber);
    if (username) params = params.set('username', username);
    return this.http.get<WorkflowTaskWorklistItem[]>(`${this.base}/worklist`, { params });
  }

  getOpenTasks(): Observable<WorkflowTaskDetail[]> {
    return this.http.get<WorkflowTaskDetail[]>(`${this.base}/open`);
  }

  getTask(userTaskKey: number): Observable<WorkflowTaskDetail> {
    return this.http.get<WorkflowTaskDetail>(`${this.base}/${userTaskKey}`);
  }

  claimTask(userTaskKey: number, request: TaskClaimRequest): Observable<WorkflowTaskDetail> {
    return this.http.post<WorkflowTaskDetail>(`${this.base}/${userTaskKey}/claim`, request);
  }

  completeTask(userTaskKey: number, request: TaskCompleteRequest): Observable<WorkflowTaskDetail> {
    return this.http.post<WorkflowTaskDetail>(`${this.base}/${userTaskKey}/complete`, request);
  }

  getApplicationTasks(applicationNumber: string): Observable<WorkflowTaskDetail[]> {
    return this.http.get<WorkflowTaskDetail[]>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/tasks/open`
    );
  }
}

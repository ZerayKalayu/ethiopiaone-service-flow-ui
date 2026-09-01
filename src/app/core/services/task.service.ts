import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  AddNoteRequest,
  ResubmitRequest,
  TaskClaimRequest,
  TaskCompleteRequest,
  TaskNote,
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

  completeTaskByElement(
    applicationNumber: string,
    elementId: string,
    request: TaskCompleteRequest
  ): Observable<WorkflowTaskDetail> {
    return this.http.post<WorkflowTaskDetail>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/tasks/${elementId}/complete`,
      request
    );
  }

  getNotes(applicationNumber: string): Observable<TaskNote[]> {
    return this.http.get<TaskNote[]>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/notes`
    );
  }

  addNote(applicationNumber: string, request: AddNoteRequest): Observable<TaskNote> {
    return this.http.post<TaskNote>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/notes`,
      request
    );
  }

  citizenResubmit(applicationNumber: string, request: ResubmitRequest): Observable<WorkflowTaskDetail> {
    return this.http.post<WorkflowTaskDetail>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/tasks/Citizen_Resubmit/resubmit`,
      request
    );
  }

  getApplicationTasks(applicationNumber: string): Observable<WorkflowTaskDetail[]> {
    return this.http.get<WorkflowTaskDetail[]>(
      `${environment.apiUrl}/workflows/applications/${applicationNumber}/tasks/open`
    );
  }
}

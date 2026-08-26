import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TransitionRequest, WorkflowState } from '../models/workflow.model';

export interface WorkflowDiagramResponse {
  bpmnXml: string;
  bpmnProcessId: string;
  processInstanceKey: number;
  tasks: {
    elementId: string;
    taskName: string;
    state: string;
    assignee: string;
  }[];
}

@Injectable({ providedIn: 'root' })
export class WorkflowService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/citizen-applications`;

  getWorkflowState(referenceNumber: string): Observable<WorkflowState> {
    return this.http.get<WorkflowState>(`${this.base}/${referenceNumber}/workflow`);
  }

  transition(referenceNumber: string, request: TransitionRequest): Observable<WorkflowState> {
    return this.http.post<WorkflowState>(`${this.base}/${referenceNumber}/transition`, request);
  }

  getWorkflowDiagram(applicationNumber: string): Observable<WorkflowDiagramResponse> {
    return this.http.get<WorkflowDiagramResponse>(
      `${this.base}/${applicationNumber}/workflow/diagram`
    );
  }
}

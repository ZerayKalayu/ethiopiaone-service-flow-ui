import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CustomWfDefinition,
  CustomWfDefinitionDetail,
CustomWfFlowNodeOption,
  CustomWfFormDefinition,
  CustomWfInstanceDetail,
  CustomWfInstanceFilters,
  CustomWfInstanceRow,
  CustomWfProcessFilters,
  CustomWfProcessRow,
  CustomWfProcessSummary,
  CustomWfTaskRow,
  TasklistProcess,
  TasklistTaskRow,
} from '../models/custom-workflow.model';

export type {
  CustomWfDefinition,
  CustomWfDefinitionDetail,
  CustomWfFlowNodeOption,
  CustomWfFormDefinition,
  CustomWfInstanceDetail,
  CustomWfInstanceRow,
  CustomWfProcessFilters,
  CustomWfProcessRow,
  CustomWfProcessSummary,
  CustomWfTaskRow,
  TasklistProcess,
  TasklistTaskRow,
};

export interface ClaimCustomTaskRequest {
  assignee: string;
}

export interface StartCustomInstanceRequest {
  definitionId: number;
  businessKey?: string;
  variables?: Record<string, unknown>;
}

export interface DeployDefinitionRequest {
  definitionKey?: string;
  /** Display name; the backend defaults to the definition key when omitted. */
  name?: string;
  bpmnXml: string;
}

/** A stored DMN, as returned by the custom-workflows DMN endpoints. */
export interface CustomWfDmnDetail {
  id: number;
  dmnKey: string;
  name: string;
  namespace: string;
  version: number;
  active: boolean;
  decisionIds: string[];
  deployedAt: string | null;
  /** Only present on the single-DMN detail responses, not on list rows. */
  dmnXml?: string;
}

/** Response of `GET /custom-workflows/dmn/decisions`. */
export interface CustomWfDecisionIds {
  decisionIds: string[];
  count: number;
}

export interface SaveDraftRequest {
  name: string;
  bpmnXml: string;
}

@Injectable({
  providedIn: 'root',
})
export class CustomWorkflowService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/custom-workflows`;
  private readonly dmnUrl = `${this.baseUrl}/dmn`;

  // --- Tasks ---

  listTasks(state: 'CREATED' | 'ASSIGNED' | 'COMPLETED'): Observable<CustomWfTaskRow[]> {
    const params = new HttpParams().set('state', state);
    return this.http.get<CustomWfTaskRow[]>(`${this.baseUrl}/tasks`, { params });
  }

  claimTask(userTaskKey: number, assignee: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/tasks/${userTaskKey}/claim`, {
      assignee,
    });
  }

  /**
   * The published form bound to a task, by the `formId` the engine snapshotted
   * from `ethio:formDefinition/@formId`.
   *
   * Lives under `/forms` rather than `/custom-workflows` because it is the form
   * catalogue the modeler publishes into, not an engine resource. A task with no
   * bound form, or a formId that is not a form id, must be treated by the caller
   * as "no form available" rather than an error: both are ordinary states.
   */
  getForm(formId: string | number): Observable<CustomWfFormDefinition> {
    return this.http.get<CustomWfFormDefinition>(
      `${environment.apiUrl}/forms/${encodeURIComponent(String(formId))}`
    );
  }

  /**
   * The PUBLISHED form bound to a task by the stable `formKey` the BPMN task
   * names (`ethio:formDefinition/@formKey`). Preferred over {@link getForm}:
   * the key tracks whichever version is currently published instead of pinning
   * the id snapshotted at deploy time, which goes stale the moment the form is
   * re-published. 404 means a stale or mis-authored key — the caller falls
   * back to {@link getForm} when it still has a formId, or shows "no form".
   */
  getFormByKey(formKey: string): Observable<CustomWfFormDefinition> {
    return this.http.get<CustomWfFormDefinition>(
      `${environment.apiUrl}/forms/by-key/${encodeURIComponent(formKey)}`
    );
  }

  completeTask(
    userTaskKey: number,
    variables?: Record<string, unknown>
  ): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(
      `${this.baseUrl}/tasks/${userTaskKey}/complete`,
      { variables: variables ?? {} }
    );
  }

  // --- Tasklist ---

  /** Published processes for the Tasklist "Processes" tab (one card per process). */
  listTasklistProcesses(): Observable<TasklistProcess[]> {
    return this.http.get<TasklistProcess[]>(`${this.baseUrl}/tasklist/processes`);
  }

  /** Open tasks for the Tasklist "Tasks" tab (CREATED + ASSIGNED, priority DESC then FIFO). */
  listTasklistTasks(): Observable<TasklistTaskRow[]> {
    return this.http.get<TasklistTaskRow[]>(`${this.baseUrl}/tasklist/tasks`);
  }

  // --- Definitions ---

  listDefinitions(latest = false): Observable<CustomWfDefinition[]> {
    const params = new HttpParams().set('latest', String(latest));
    return this.http.get<CustomWfDefinition[]>(`${this.baseUrl}/definitions`, { params });
  }

  getDefinition(id: number): Observable<CustomWfDefinitionDetail> {
    return this.http.get<CustomWfDefinitionDetail>(`${this.baseUrl}/definitions/${id}`);
  }

  getDefinitionXml(id: number): Observable<CustomWfDefinitionDetail> {
    return this.http.get<CustomWfDefinitionDetail>(`${this.baseUrl}/definitions/${id}/xml`);
  }

  // --- DMN ---

  /** Every decision id a `<businessRuleTask>` can call against an active DMN. */
  listCallableDecisionIds(): Observable<CustomWfDecisionIds> {
    return this.http.get<CustomWfDecisionIds>(`${this.dmnUrl}/decisions`);
  }

  /**
   * An active DMN, including its XML, resolved by the decision id declared in
   * the document. 404s when no active DMN declares that decision.
   */
  getDmnByDecisionId(decisionId: string): Observable<CustomWfDmnDetail> {
    return this.http.get<CustomWfDmnDetail>(
      `${this.dmnUrl}/by-decision/${encodeURIComponent(decisionId)}`
    );
  }

  /**
   * A DMN by primary key.
   *
   * Note: decision evaluation is deliberately absent from this client. There is
   * no evaluate endpoint - decisions are evaluated server-side by the engine's
   * `decision-eval` handler when a process reaches its business rule task, so
   * that is the only place a result can be authoritative.
   */
  getDmn(id: number): Observable<CustomWfDmnDetail> {
    return this.http.get<CustomWfDmnDetail>(`${this.dmnUrl}/${id}`);
  }

  /**
   * All deployed DMN definitions (active and inactive) as stored in the
   * custom DMN registry.
   */
  listDmns(): Observable<CustomWfDmnDetail[]> {
    return this.http.get<CustomWfDmnDetail[]>(this.dmnUrl);
  }

  saveDraft(id: number, request: SaveDraftRequest): Observable<CustomWfDefinitionDetail> {
    return this.http.put<CustomWfDefinitionDetail>(`${this.baseUrl}/definitions/${id}`, request);
  }

  deployDefinition(request: DeployDefinitionRequest): Observable<CustomWfDefinition> {
    return this.http.post<CustomWfDefinition>(`${this.baseUrl}/definitions`, request);
  }

  // --- Processes (Operate-style) ---

  listProcesses(filters: CustomWfProcessFilters = {}): Observable<CustomWfProcessRow[]> {
    let params = new HttpParams();
    if (filters.name) params = params.set('name', filters.name);
    if (filters.version != null) params = params.set('version', String(filters.version));
    if (filters.flowNode) params = params.set('flowNode', filters.flowNode);
    if (filters.active != null) params = params.set('active', String(filters.active));
    if (filters.incidents != null) params = params.set('incidents', String(filters.incidents));
    return this.http.get<CustomWfProcessRow[]>(`${this.baseUrl}/processes`, { params });
  }

  listFlowNodes(definitionKey: string): Observable<CustomWfFlowNodeOption[]> {
    return this.http.get<CustomWfFlowNodeOption[]>(
      `${this.baseUrl}/processes/${encodeURIComponent(definitionKey)}/flow-nodes`
    );
  }

  /** Process Dashboard counters (running / active / incident / suspended). */
  getProcessSummary(): Observable<CustomWfProcessSummary> {
    return this.http.get<CustomWfProcessSummary>(`${this.baseUrl}/processes/summary`);
  }

  // --- Instances ---

  listInstances(filters: CustomWfInstanceFilters = {}): Observable<CustomWfInstanceRow[]> {
    let params = new HttpParams();
    if (filters.definitionKey) params = params.set('definitionKey', filters.definitionKey);
    if (filters.version != null) params = params.set('version', String(filters.version));
    if (filters.state) {
      const states = Array.isArray(filters.state) ? filters.state : [filters.state];
      params = params.set('state', states.join(','));
    }
    if (filters.flowNode) params = params.set('flowNode', filters.flowNode);
    return this.http.get<CustomWfInstanceRow[]>(`${this.baseUrl}/instances`, { params });
  }

  getInstance(instanceKey: string): Observable<CustomWfInstanceDetail> {
    return this.http.get<CustomWfInstanceDetail>(`${this.baseUrl}/instances/${instanceKey}`);
  }

  startInstance(request: StartCustomInstanceRequest): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances`, request);
  }

  terminateInstance(instanceKey: string): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances/${instanceKey}/terminate`, {});
  }

  suspendInstance(instanceKey: string): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances/${instanceKey}/suspend`, {});
  }

  resumeInstance(instanceKey: string): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances/${instanceKey}/resume`, {});
  }

  cancelInstance(instanceKey: string): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances/${instanceKey}/cancel`, {});
  }

  resolveIncident(instanceKey: string): Observable<CustomWfInstanceRow> {
    return this.http.post<CustomWfInstanceRow>(`${this.baseUrl}/instances/${instanceKey}/resolve-incident`, {});
  }

  streamInstanceEvents(instanceKey: string): EventSource {
    return new EventSource(`${this.baseUrl}/instances/${instanceKey}/events`);
  }
}
export type CustomWfInstanceStatus =
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'INCIDENT'
  | 'COMPLETED'
  | 'TERMINATED'
  | 'CANCELED';
export type CustomWfTokenState = 'ACTIVE' | 'COMPLETED' | 'CANCELED';
export type CustomWfTaskState = 'CREATED' | 'ASSIGNED' | 'COMPLETED' | 'CANCELED';
export type CustomWfTransitionType =
  | 'STARTED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'RESUMED'
  | 'INCIDENT'
  | 'INCIDENT_RESOLVED'
  | 'COMPLETED'
  | 'TERMINATED'
  | 'CANCELED';

export interface CustomWfDefinition {
  id: number;
  definitionKey: string;
  name: string;
  version: number;
  active: boolean;
  deployedAt: string;
  hasXml: boolean;
}

export interface CustomWfDefinitionDetail {
  id: number;
  definitionKey: string;
  bpmnXml: string;
  /** Composed from the definitions list row (present on getDefinition()). */
  name?: string;
  version?: number;
  deployed?: boolean;
  /** Alias of definitionKey, matched by the modeler page + deploy requests. */
  bpmnProcessId?: string;
}

/** Operate-style Processes list row (one deployed definition version + counters). */
export interface CustomWfProcessRow {
  id: number;
  definitionKey: string;
  processId: string;
  processName: string;
  name: string;
  version: number;
  active: boolean;
  deployedAt: string;
  runningInstances: number;
  completedInstances: number;
  totalInstances: number;
  incidents: number;
}

/** A selectable flow node for the Operate-style "Flow Node" filter. */
export interface CustomWfFlowNodeOption {
  id: string;
  name: string;
  type: string;
  candidateGroups: string;
}

/** Process Dashboard counters across all custom-engine instances. */
export interface CustomWfProcessSummary {
  runningCount: number;
  activeCount: number;
  incidentCount: number;
  suspendedCount: number;
}

export interface CustomWfProcessFilters {
  name?: string;
  version?: number;
  flowNode?: string;
  active?: boolean;
  incidents?: boolean;
}

export interface CustomWfInstanceFilters {
  definitionKey?: string;
  version?: number;
  /** One state or a comma-joined list (e.g. ACTIVE,SUSPENDED,INCIDENT) — maps to Operate's Instances States groups. */
  state?: CustomWfInstanceStatus | CustomWfInstanceStatus[];
  flowNode?: string;
}

export interface CustomWfToken {
  id: number;
  elementId: string;
  elementType: string;
  taskName: string;
  state: CustomWfTokenState;
  branchId: string;
  arrivedAt: string;
  completedAt: string | null;
}

export interface CustomWfTask {
  id: number;
  elementId: string;
  taskName: string;
  assignee: string;
  state: CustomWfTaskState;
  candidateGroups: string;
}

export interface CustomWfInstanceRow {
  instanceKey: string;
  /** Resolved process name (BPMN process name -> definition name -> definition key). */
  processName?: string;
  definitionKey: string;
  definitionVersion?: number;
  status: CustomWfInstanceStatus;
  businessKey: string;
  startedAt: string;
  endedAt: string | null;
}

export interface CustomWfInstanceTransition {
  transition: CustomWfTransitionType;
  fromStatus: CustomWfInstanceStatus | null;
  toStatus: CustomWfInstanceStatus;
  elementId: string | null;
  message: string | null;
  occurredAt: string;
}

export interface CustomWfInstanceDetail {
  instanceKey: string;
  definitionId: number;
  definitionKey: string;
  definitionVersion: number;
  status: CustomWfInstanceStatus;
  businessKey: string;
  startDate: string;
  endDate: string | null;
  incidentElementId: string | null;
  incidentMessage: string | null;
  variables: Record<string, unknown>;
  transitions: CustomWfInstanceTransition[];
  tokens: CustomWfToken[];
  tasks: CustomWfTask[];
}

export interface CustomWfTaskRow {
  id: number;
  instanceKey: string;
  elementId: string;
  taskName: string;
  assignee: string;
  state: CustomWfTaskState;
  candidateGroups: string;
  /**
   * The published form the BPMN task is bound to (`ethio:formDefinition/@formId`,
   * snapshotted onto the task by the engine), or '' when the task has no form.
   * Empty string rather than null/undefined because the API sends '' for absent.
   */
  formId?: string;
  /**
   * The stable form key the task is bound to (`ethio:formDefinition/@formKey`,
   * V45). Preferred over `formId` when present — the key resolves to whichever
   * version is currently PUBLISHED instead of pinning a retired row. '' when
   * unbound, like `formId`.
   */
  formKey?: string;
}

/**
 * A published form from `GET /api/v1/forms/{id}`. `schema` is the stored
 * form-js/JSON-Schema document; `variableMapping` maps form field keys onto the
 * process variable each field writes (an identity map when unset, which is how
 * the modeler's form editor writes it).
 */
export interface CustomWfFormDefinition {
  id: number;
  title: string;
  serviceId: string;
  serviceType?: string | null;
  version: number;
  status: 'DRAFT' | 'PUBLISHED' | 'RETIRED';
  fieldKeys?: string[];
  schema?: unknown;
  variableMapping?: Record<string, string>;
}

/** Camunda-style 0-100 urgency bands for the Tasklist priority chips. */
export type TasklistPriorityBand = 'Low' | 'Medium' | 'High' | 'Critical';

/** Malam TaskList "Processes" tab: one published (latest) process card. */
export interface TasklistProcess {
  id: number;
  definitionKey: string;
  bpmnProcessId: string;
  name: string;
  version: number;
  active: boolean;
  hasStartForm: boolean;
}

/** Malam TaskList "Tasks" tab: an open task with instance context + priority. */
export interface TasklistTaskRow {
  id: number;
  instanceKey: string;
  definitionKey: string;
  processName: string;
  businessKey: string;
  elementId: string;
  taskName: string;
  assignee: string;
  state: CustomWfTaskState;
  candidateGroups: string;
  priority: number;
  createdAt: string;
  /** Published form bound to the task ('' when unbound); see CustomWfTaskRow.formId. */
  formId?: string;
  /** Stable form key bound to the task ('' when unbound); see CustomWfTaskRow.formKey. */
  formKey?: string;
}

export interface CustomWfTokenEvent {
  instanceKey: string;
  elementId: string;
  elementType: string;
  transition: string;
  at: string;
}

export interface CustomWfInstanceEvent {
  instanceKey: string;
  fromStatus: CustomWfInstanceStatus | null;
  toStatus: CustomWfInstanceStatus;
  transition: CustomWfTransitionType;
  elementId: string | null;
  message: string | null;
  at: string;
}

export interface CustomWfInstanceLogEntry extends CustomWfInstanceEvent {
  kind: 'instance';
}

export interface CustomWfDeployRequest {
  definitionKey?: string;
  name?: string;
  bpmnXml: string;
}

export interface CustomWfStartRequest {
  definitionId: number;
  businessKey?: string;
  variables?: Record<string, unknown>;
}

/**
 * Client-side-only types for the bpmn-js token simulator in the modeler
 * (BpmnSimulationService). These describe an in-memory "run this diagram"
 * walk, not a real backend process instance — kept separate from the
 * CustomWf* backend DTOs above.
 */
export interface TokenLogEntry {
  elementId: string;
  elementName: string;
  elementType: string;
  timestamp: string;
  message: string;
}

export interface ProcessInstanceState {
  instanceId: string;
  definitionId: string;
  status: 'running' | 'completed' | 'terminated';
  activeElementIds: string[];
  log: TokenLogEntry[];
  startedAt: string;
  endedAt?: string;
}
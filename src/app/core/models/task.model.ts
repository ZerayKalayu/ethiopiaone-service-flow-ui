export type WorkflowTaskState = 'CREATED' | 'ASSIGNED' | 'COMPLETED' | 'CANCELED';

export interface WorkflowTaskWorklistItem {
  id: string;
  userTaskKey: number;
  processInstanceKey: number;
  elementId: string;
  taskName: string;
  businessKey: string;
  assignee: string | null;
  requiredRole: string | null;
  state: WorkflowTaskState;
  createdAt: string;
  claimedAt: string | null;
  serviceName: string | null;
  serviceCategory: string | null;
  applicantFullName: string | null;
  applicationStatus: string | null;
  engineType?: 'CAMUNDA' | 'CUSTOM';
  instanceKey?: string | null;
}

export interface WorkflowTaskContext {
  referenceNumber: string;
  serviceName: string;
  serviceType: string | null;
  processingOption: string | null;
  applicantName: string | null;
}

export interface WorkflowTaskDetail {
  id: string;
  userTaskKey: number;
  elementId: string;
  taskName: string;
  businessKey: string;
  assignee: string | null;
  state: WorkflowTaskState;
  createdAt: string;
  claimedAt: string | null;
  completedAt: string | null;
  requiredRole: string | null;
  formKey: string | null;
  formSchema: Record<string, unknown> | null;
  context: WorkflowTaskContext | null;
  variables: Record<string, unknown>;
  submitLabel: string | null;
}

export interface TaskClaimRequest {
  assignee: string;
  changedBy: string;
}

export interface TaskCompleteRequest {
  variables?: Record<string, unknown>;
  changedBy: string;
  comment?: string;
  decision?: 'APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';
  correctionReason?: string;
}

export type NoteType = 'COMMENT' | 'CORRECTION_REQUEST' | 'RESUBMISSION' | 'SYSTEM';

export interface TaskNote {
  id: string;
  applicationId: string;
  workflowTaskId: string | null;
  author: string;
  authorRole: string | null;
  body: string;
  noteType: NoteType;
  correctionStep: string | null;
  createdAt: string;
}

export interface AddNoteRequest {
  author: string;
  authorRole?: string;
  body: string;
}

export interface ResubmitRequest {
  username: string;
  returnTo?: string;
  message?: string;
}

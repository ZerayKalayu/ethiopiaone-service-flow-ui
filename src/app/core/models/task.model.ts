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
}

export interface TaskClaimRequest {
  assignee: string;
  changedBy: string;
}

export interface TaskCompleteRequest {
  variables?: Record<string, unknown>;
  changedBy: string;
}

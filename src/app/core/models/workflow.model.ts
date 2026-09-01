export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RECEIVED'
  | 'UNDER_REVIEW'
  | 'INFORMATION_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED';

export type WorkflowStep =
  | 'SUBMISSION'
  | 'DOCUMENT_VERIFICATION'
  | 'PAYMENT'
  | 'SUPERVISOR_REVIEW'
  | 'ISSUANCE';

export type WorkflowOutcome =
  | 'STARTED'
  | 'COMPLETED'
  | 'APPROVED'
  | 'REJECTED'
  | 'FAILED'
  | 'RETURNED'
  | 'ESCALATED';

export interface WorkflowState {
  applicationId: string;
  referenceNumber: string;
  serviceName: string;
  currentStatus: ApplicationStatus;
  currentStep: WorkflowStep;
  stepOutcome?: WorkflowOutcome;
  allowedTransitions: AllowedTransition[];
  history: WorkflowHistoryEntry[];
  updatedAt: string;
}

export interface AllowedTransition {
  label: string;
  toStatus: ApplicationStatus;
  toStep: WorkflowStep;
  outcome: WorkflowOutcome;
  buttonStyle: 'primary' | 'success' | 'danger' | 'warning' | 'info';
  requiresComment: boolean;
  confirmMessage: string;
}

export interface WorkflowHistoryEntry {
  fromStatus: ApplicationStatus;
  toStatus: ApplicationStatus;
  step: WorkflowStep;
  outcome: WorkflowOutcome;
  comment?: string;
  changedBy: string;
  changedAt: string;
}

export interface TransitionRequest {
  toStatus: ApplicationStatus;
  toStep: WorkflowStep;
  outcome: WorkflowOutcome;
  comment?: string;
}

export const WORKFLOW_STEPS: {
  step: WorkflowStep;
  label: string;
  icon: string;
}[] = [
  { step: 'SUBMISSION', label: 'Submission', icon: 'description' },
  { step: 'DOCUMENT_VERIFICATION', label: 'Document Verification', icon: 'fact_check' },
  { step: 'PAYMENT', label: 'Payment', icon: 'payments' },
  { step: 'SUPERVISOR_REVIEW', label: 'Supervisor Review', icon: 'supervisor_account' },
  { step: 'ISSUANCE', label: 'Issuance', icon: 'verified' },
];

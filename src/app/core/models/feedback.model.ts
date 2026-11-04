export enum CommentVisibility {
  INTERNAL = 'INTERNAL',
  CITIZEN_VISIBLE = 'CITIZEN_VISIBLE'
}

export enum CommentType {
  COMMENT = 'COMMENT',
  INFO_REQUEST = 'INFO_REQUEST',
  CITIZEN_RESPONSE = 'CITIZEN_RESPONSE',
  SYSTEM = 'SYSTEM'
}

export interface ApplicationComment {
  id: string;
  applicationId: string;
  taskId?: string | null;
  authorId: string;
  authorRole: string;
  visibility: CommentVisibility;
  type: CommentType;
  body: string;
  createdAt: string;
}

export enum InfoRequestItemKind {
  DOCUMENT = 'DOCUMENT',
  PAYMENT = 'PAYMENT',
  FIELD_CORRECTION = 'FIELD_CORRECTION'
}

export enum InfoRequestStatus {
  OPEN = 'OPEN',
  FULFILLED = 'FULFILLED',
  CANCELLED = 'CANCELLED'
}

export interface InfoRequestItem {
  id: string;
  infoRequestId: string;
  kind: InfoRequestItemKind;
  label: string;
  documentTypeCode?: string | null;
  amount?: number | null;
  currency?: string | null;
  required: boolean;
  fulfilled: boolean;
}

export interface InfoRequest {
  id: string;
  applicationId: string;
  taskId?: string | null;
  requestedBy: string;
  status: InfoRequestStatus;
  dueDate?: string | null;
  createdAt: string;
  fulfilledAt?: string | null;
  items: InfoRequestItem[];
}

export interface PublicOrganization {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationRequest {
  code: string;
  name: string;
  description?: string | null;
  active?: boolean | null;
}

export interface PublicServiceCategory {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicServiceDefinition {
  id: string;
  categoryId: string;
  orgId: string;
  code: string;
  name: string;
  description?: string | null;
  status: string;
  bpmnProcessId?: string | null;
  defaultCost?: number | null;
  defaultProcessingDays?: number | null;
  requiresDocuments: boolean;
  online: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicServiceType {
  id: string;
  serviceId: string;
  typeCode: string;
  displayName: string;
  cost?: number | null;
  processingDays?: number | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRequest {
  code: string;
  name: string;
  description?: string | null;
  active?: boolean | null;
}

export interface ServiceRequest {
  categoryId: string;
  orgId: string;
  code: string;
  name: string;
  description?: string | null;
  status?: string | null;
  bpmnProcessId?: string | null;
  defaultCost?: number | null;
  defaultProcessingDays?: number | null;
  requiresDocuments?: boolean | null;
  online?: boolean | null;
}

export interface ServiceTypeRequest {
  serviceId: string;
  typeCode: string;
  displayName: string;
  cost?: number | null;
  processingDays?: number | null;
  active?: boolean | null;
}

export interface PublicServiceDocument {
  id: string;
  serviceTypeId: string;
  documentName: string;
  documentCode: string;
  mandatory: boolean;
  maxCount: number;
}

export interface DocumentRequest {
  serviceTypeId: string;
  documentName: string;
  documentCode: string;
  mandatory?: boolean | null;
  maxCount?: number | null;
}

export interface ProcessDeployment {
  bpmnProcessId: string;
  version: number;
  processDefinitionKey: number;
  deploymentStatus: string;
  resourceName: string;
  deployedAt?: string;
  taskCount: number;
}

export interface ProcessTaskMetadata {
  elementId: string;
  taskName: string;
  candidateGroups: string[];
  formId: string;
}

export interface ServiceBinding {
  id: string;
  serviceId: string;
  serviceName: string;
  bpmnProcessId: string;
  processDefinitionKey: number;
  active: boolean;
  lifecycleStatus: string;
  createdAt: string;
}

export interface AdminAuditEntry {
  id: number;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

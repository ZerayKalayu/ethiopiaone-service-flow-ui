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

export type FormFieldType = 'TEXT' | 'DATE' | 'ENUM' | 'NUMBER' | 'BOOLEAN' | 'FILE';

export interface FormField {
  key: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  allowedValues: string[];
  min?: number | null;
  max?: number | null;
  maxLength?: number | null;
  /**
   * When true, allows selecting multiple files for this field.
   * Only used when the multi-file-upload feature flag is enabled.
   * Default: false (backward compatible).
   */
  multiple?: boolean;
  /**
   * Maximum number of files allowed for this field.
   * Only considered when `multiple` is true.
   */
  maxFiles?: number;
  /**
   * Maximum size per file in MB.
   * Only considered when `multiple` is true.
   */
  maxFileSizeMb?: number;
  /**
   * Maximum total size in MB for all files uploaded to this field.
   * Only considered when `multiple` is true.
   */
  maxTotalSizeMb?: number;
  /**
   * Accepted MIME types, comma-separated (e.g. "image/*,application/pdf").
   * Only considered when `multiple` is true.
   */
  accept?: string;
}

export interface ServiceFormSchema {
  serviceId: string;
  serviceCategory: string | null;
  bpmnProcessId: string | null;
  type: string | null;
  title: string | null;
  configured: boolean;
  fields: FormField[];
  /**
   * The raw JSON Schema of the service's PUBLISHED package form (P4), or null
   * on the YAML-configured fallback where only the lossy `fields` flattening
   * exists. Preferred over `fields` for rendering: it carries enum choices,
   * required flags, bounds and types that the flattening drops.
   */
  formSchema?: Record<string, unknown> | null;
  /** The stable key of that published form; null on the YAML fallback. */
  formKey?: string | null;
  /** Version of the resolved published form (for in-flight display). */
  formVersion?: number | null;
  /** Status of the resolved published form (PUBLISHED). */
  formStatus?: string | null;
}

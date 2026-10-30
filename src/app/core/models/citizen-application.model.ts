import { ApplicationStatus } from './application-status.enum';

export interface CitizenApplicationStatus {
  referenceNumber: string;
  applicationStatus: string;
  updatedAt: string;
}

export interface CitizenApplicationSummary {
  referenceNumber: string;
  serviceName: string;
  applicantName: string;
  applicationStatus: ApplicationStatus;
  submittedAt: string;
}

export interface PagedResponse<T = CitizenApplicationSummary> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface Applicant {
  fullName: string;
  fatherName: string;
  grandfatherName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  phoneNumber: string;
  email: string;
  region: string;
  zone: string;
  woreda: string;
  kebele: string;
  houseNumber: string;
}

export interface UploadedDocument {
  id: string;
  originalFileName: string;
  contentType: string;
  size: number;
  storageUrl: string;
  bucketName?: string;
  objectName?: string;
}

export interface ServiceFormData {
  formType?: string;
  travelPurpose?: string;
  destinationCountry?: string;
  processingType?: string;
  businessName?: string;
  businessType?: string;
  capitalAmount?: number;
  [key: string]: unknown;
}

export interface ApplicationDetailsResponse {
  applicationId: string;
  referenceNumber: string;
  applicationStatus: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: string;
  applicant: Applicant;
  documents: UploadedDocument[];
  serviceFormData: ServiceFormData;
  submittedAt: string;
  updatedAt: string;
  correctionRequestedBy?: string | null;
  correctionRequestedAt?: string | null;
  correctionMessage?: string | null;
  correctionCount?: number | null;
  maxCorrections?: number | null;
  engineType?: string | null;
  customInstanceKey?: string | null;
  /** Form row pinned when the application was submitted, and its version. */
  formDefinitionId?: string | number | null;
  formVersion?: number | null;
}

export interface ReviewDecisionRequest {
  comment: string;
}

export interface SubmitApplicantInfo {
  fullName?: string;
  fatherName?: string;
  grandfatherName?: string;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  phoneNumber: string;
  email: string;
  region?: string;
  zone?: string;
  woreda?: string;
  kebele?: string;
  houseNumber?: string;
}

export interface SubmitCitizenApplicationRequest {
  serviceId: string;
  applicationId: string;
  serviceName: string;
  serviceCategory: string;
  serviceType?: string | null;
  applicantInfo: SubmitApplicantInfo;
  serviceFormData: Record<string, unknown>;
  uploadedDocuments: unknown[];
}

export interface ApplicationSubmittedResponse {
  applicationNumber: string;
  applicationStatus: string;
  serviceName: string;
  serviceCategory: string;
  submittedAt: string;
  message: string;
}

export interface PresignedUploadRequest {
  applicationId: string;
  fileName: string;
  contentType: string;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  objectName: string;
  bucket: string;
  endpoint: string;
  downloadUrl: string;
}

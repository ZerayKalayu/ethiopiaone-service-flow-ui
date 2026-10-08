import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CategoryRequest,
  DocumentRequest,
  OrganizationRequest,
  ProcessDeployment,
  ProcessTaskMetadata,
  PublicServiceCategory,
  PublicOrganization,
  PublicServiceDefinition,
  PublicServiceDocument,
  PublicServiceType,
  ServiceBinding,
  ServiceRequest,
  ServiceTypeRequest,
  AdminAuditEntry,
  ServiceFormSchema,
} from '../models/service-catalog.model';

@Injectable({ providedIn: 'root' })
export class ServiceCatalogService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/catalog`;

  // ---- Organizations ----
  listOrganizations(): Observable<PublicOrganization[]> {
    return this.http.get<PublicOrganization[]>(`${this.base}/organizations`);
  }
  createOrganization(req: OrganizationRequest): Observable<PublicOrganization> {
    return this.http.post<PublicOrganization>(`${this.base}/organizations`, req);
  }
  updateOrganization(id: string, req: OrganizationRequest): Observable<PublicOrganization> {
    return this.http.put<PublicOrganization>(`${this.base}/organizations/${id}`, req);
  }
  deleteOrganization(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/organizations/${id}`);
  }

  // ---- Categories ----
  listCategories(): Observable<PublicServiceCategory[]> {
    return this.http.get<PublicServiceCategory[]>(`${this.base}/categories`);
  }
  createCategory(req: CategoryRequest): Observable<PublicServiceCategory> {
    return this.http.post<PublicServiceCategory>(`${this.base}/categories`, req);
  }
  updateCategory(id: string, req: CategoryRequest): Observable<PublicServiceCategory> {
    return this.http.put<PublicServiceCategory>(`${this.base}/categories/${id}`, req);
  }
  deleteCategory(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  // ---- Services ----
  listServices(categoryId?: string): Observable<PublicServiceDefinition[]> {
    const params = categoryId ? `?categoryId=${categoryId}` : '';
    return this.http.get<PublicServiceDefinition[]>(`${this.base}/services${params}`);
  }
  createService(req: ServiceRequest): Observable<PublicServiceDefinition> {
    return this.http.post<PublicServiceDefinition>(`${this.base}/services`, req);
  }
  updateService(id: string, req: ServiceRequest): Observable<PublicServiceDefinition> {
    return this.http.put<PublicServiceDefinition>(`${this.base}/services/${id}`, req);
  }
  deleteService(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/services/${id}`);
  }

  // ---- Service types ----
  listServiceTypes(serviceId?: string): Observable<PublicServiceType[]> {
    const params = serviceId ? `?serviceId=${serviceId}` : '';
    return this.http.get<PublicServiceType[]>(`${this.base}/service-types${params}`);
  }
  createServiceType(req: ServiceTypeRequest): Observable<PublicServiceType> {
    return this.http.post<PublicServiceType>(`${this.base}/service-types`, req);
  }
  updateServiceType(id: string, req: ServiceTypeRequest): Observable<PublicServiceType> {
    return this.http.put<PublicServiceType>(`${this.base}/service-types/${id}`, req);
  }
  deleteServiceType(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/service-types/${id}`);
  }

  // ---- Documents ----
  listDocuments(serviceTypeId?: string): Observable<PublicServiceDocument[]> {
    const params = serviceTypeId ? `?serviceTypeId=${serviceTypeId}` : '';
    return this.http.get<PublicServiceDocument[]>(`${this.base}/documents${params}`);
  }
  createDocument(req: DocumentRequest): Observable<PublicServiceDocument> {
    return this.http.post<PublicServiceDocument>(`${this.base}/documents`, req);
  }
  updateDocument(id: string, req: DocumentRequest): Observable<PublicServiceDocument> {
    return this.http.put<PublicServiceDocument>(`${this.base}/documents/${id}`, req);
  }
  deleteDocument(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/documents/${id}`);
  }

  // ---- Dynamic form schema (schema-driven apply) ----
  getFormSchema(serviceId: string, type?: string): Observable<ServiceFormSchema> {
    const params = type ? `?type=${encodeURIComponent(type)}` : '';
    return this.http.get<ServiceFormSchema>(`${this.base}/services/${serviceId}/form-schema${params}`);
  }

  // ---- Process Deployments ----
  private readonly adminBase = `${environment.apiUrl}/admin/processes`;

  listProcesses(): Observable<ProcessDeployment[]> {
    return this.http.get<ProcessDeployment[]>(this.adminBase);
  }
  updateProcessStatus(bpmnProcessId: string, status: string): Observable<{ status: string }> {
    return this.http.put<{ status: string }>(`${this.adminBase}/${bpmnProcessId}/status`, { status });
  }
  getProcessMetadata(bpmnProcessId: string): Observable<ProcessTaskMetadata[]> {
    return this.http.get<ProcessTaskMetadata[]>(`${this.adminBase}/${bpmnProcessId}/metadata`);
  }

  // ---- Deploy (explicit service-bind + audit) ----
  deployProcess(file: File, serviceId?: string): Observable<ProcessDeployment> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    if (serviceId) {
      formData.append('serviceId', serviceId);
    }
    return this.http.post<ProcessDeployment>(`${this.adminBase}/deploy`, formData);
  }

  // ---- Service Bindings ----
  listBindings(): Observable<ServiceBinding[]> {
    return this.http.get<ServiceBinding[]>(`${this.adminBase}/bindings`);
  }
  updateBindingStatus(id: string, status: string): Observable<{ status: string }> {
    return this.http.put<{ status: string }>(`${this.adminBase}/bindings/${id}/status`, { status });
  }

  // ---- Audit trail ----
  listAudit(): Observable<AdminAuditEntry[]> {
    return this.http.get<AdminAuditEntry[]>(`${this.adminBase}/audit`);
  }
}

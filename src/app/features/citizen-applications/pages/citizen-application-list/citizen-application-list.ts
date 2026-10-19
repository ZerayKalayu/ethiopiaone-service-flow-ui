import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { DatePipe } from '@angular/common';

import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { AuthService } from '../../../../core/services/auth.service';
import {
  CitizenApplicationStatus,
  CitizenApplicationSummary,
  PagedResponse,
} from '../../../../core/models/citizen-application.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-citizen-application-list',
  imports: [
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatTableModule,
    MatChipsModule,
    DatePipe,
    PageHeader,
    StatusBadge,
  ],
  templateUrl: './citizen-application-list.html',
  styleUrls: ['./citizen-application-list.scss'],
})
export class CitizenApplicationList implements OnInit {
  private readonly service = inject(CitizenApplicationService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  /**
   * Citizens only ever receive their own applications from the backend, so the
   * page is worded as a personal list for them and as a management view for
   * agency officers / super admins.
   */
  protected readonly isCitizen = computed(() => this.auth.userRole() === 'CITIZEN');

  protected readonly columns = [
    'referenceNumber',
    'serviceName',
    'applicantName',
    'applicationStatus',
    'submittedAt',
    'actions',
  ];

  protected readonly applications = signal<CitizenApplicationSummary[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly currentPage = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly totalElements = signal(0);

  protected readonly searchTerm = signal('');
  protected readonly searching = signal(false);
  protected readonly searchResult = signal<CitizenApplicationStatus | null>(null);
  protected readonly searchError = signal('');
  protected readonly searchedTerm = signal('');

  ngOnInit(): void {
    this.loadPage(0);
  }

  loadPage(page: number): void {
    this.loading.set(true);
    this.error.set('');
    this.service.getApplications(page, this.pageSize()).subscribe({
      next: (response: PagedResponse) => this.applyPage(response),
      error: () => {
        this.error.set('Failed to load applications.');
        this.loading.set(false);
      },
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageSize.set(event.pageSize);
    this.loadPage(event.pageIndex);
  }

  search(): void {
    const term = this.searchTerm().trim();
    if (!term) return;
    this.searching.set(true);
    this.searchError.set('');
    this.searchedTerm.set(term);
    this.service.getApplicationStatus(term).subscribe({
      next: (status) => {
        this.searching.set(false);
        this.searchError.set('');
        this.searchResult.set(status);
      },
      error: (err) => {
        this.searching.set(false);
        this.searchResult.set(null);
        this.searchError.set(
          err.status === 404
            ? `No application found with reference number "${term}".`
            : 'An error occurred while searching.'
        );
      },
    });
  }

  clearSearch(): void {
    this.searchTerm.set('');
    this.searchResult.set(null);
    this.searchError.set('');
    this.searchedTerm.set('');
  }

  review(referenceNumber: string): void {
    this.router.navigate(['/applications', referenceNumber, 'review']);
  }

  openWorkflow(referenceNumber: string): void {
    this.router.navigate(['/applications', referenceNumber, 'workflow']);
  }

  openStatus(referenceNumber: string): void {
    this.router.navigate(['/applications', referenceNumber, 'status']);
  }

  applyForService(): void {
    this.router.navigate(['/apply']);
  }

  private applyPage(response: PagedResponse): void {
    this.applications.set(response.content);
    this.totalElements.set(response.totalElements);
    this.currentPage.set(response.page);
    this.loading.set(false);
  }
}

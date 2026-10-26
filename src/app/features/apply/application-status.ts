import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';

@Component({
  selector: 'app-application-status',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule, MatCardModule, MatIconModule, PageHeader],
  templateUrl: './application-status.html',
  styleUrls: ['./application-status.scss'],
})
export class ApplicationStatusPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  applicationNumber = '';
  applicationStatus = '';
  serviceName = '';
  message = '';

  constructor() {
    const q = this.route.snapshot.queryParamMap;
    this.applicationNumber = q.get('applicationNumber') || '';
    this.applicationStatus = q.get('applicationStatus') || '';
    this.serviceName = q.get('serviceName') || '';
    this.message = q.get('message') || '';
    if (!this.applicationNumber) {
      this.router.navigate(['/apply']);
    }
  }
}

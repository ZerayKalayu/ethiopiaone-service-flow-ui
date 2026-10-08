import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { CitizenApplicationService } from '../../../../core/services/citizen-application.service';
import { ApplicationDetailsResponse } from '../../../../core/models/citizen-application.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { OperateInstanceViewComponent } from '../../components/operate-instance-view/operate-instance-view';

@Component({
  selector: 'app-custom-citizen-panel',
  imports: [
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatSnackBarModule,
    PageHeader,
    OperateInstanceViewComponent,
  ],
  templateUrl: './citizen-panel.html',
  styleUrls: ['./citizen-panel.scss'],
})
export class CustomCitizenPanelPage {
  private readonly citizenService = inject(CitizenApplicationService);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly referenceNumber = this.route.snapshot.paramMap.get('referenceNumber') ?? '';
  protected readonly application = signal<ApplicationDetailsResponse | null>(null);
  protected readonly instanceKey = signal('');
  protected readonly loading = signal(true);
  protected readonly notCustom = signal(false);

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.citizenService.getApplication(this.referenceNumber).subscribe({
      next: (app) => {
        this.application.set(app);
        if (app.engineType !== 'CUSTOM' || !app.customInstanceKey) {
          this.notCustom.set(true);
          this.loading.set(false);
          return;
        }
        this.instanceKey.set(app.customInstanceKey);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notCustom.set(true);
        this.snackBar.open('Application not found.', 'Close', { duration: 4000 });
      },
    });
  }
}

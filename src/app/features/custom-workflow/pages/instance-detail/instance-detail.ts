import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { CustomWorkflowService } from '../../../../core/services/custom-workflow.service';
import { CustomWfInstanceDetail } from '../../../../core/models/custom-workflow.model';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { OperateInstanceViewComponent } from '../../components/operate-instance-view/operate-instance-view';

@Component({
  selector: 'app-custom-instance-detail',
  imports: [MatProgressBarModule, PageHeader, OperateInstanceViewComponent],
  templateUrl: './instance-detail.html',
})
export class CustomInstanceDetailPage {
  private readonly service = inject(CustomWorkflowService);
  private readonly route = inject(ActivatedRoute);

  protected readonly instanceKey = this.route.snapshot.paramMap.get('instanceKey') ?? '';
  protected readonly loading = signal(true);
  protected readonly header = signal<{ title: string; subtitle: string } | null>(null);

  constructor() {
    this.service.getInstance(this.instanceKey).subscribe({
      next: (detail: CustomWfInstanceDetail) => {
        this.header.set({
          title: 'Instance ' + detail.instanceKey.slice(0, 8) + '…',
          subtitle: detail.definitionKey + ' v' + detail.definitionVersion + ' · ' + detail.businessKey,
        });
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }
}

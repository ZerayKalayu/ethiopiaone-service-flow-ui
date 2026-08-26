import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { WorkflowState } from '../../../core/models/workflow.model';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { WorkflowPanelComponent } from './workflow-panel.component';

@Component({
  selector: 'app-application-detail',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule,
    MatProgressBarModule,
    PageHeader,
    WorkflowPanelComponent,
  ],
  templateUrl: './application-detail.component.html',
  styleUrls: ['./application-detail.component.scss'],
})
export class ApplicationDetailComponent {
  /** Bound from the `:referenceNumber` route parameter. */
  readonly referenceNumber = input.required<string>();

  latestState: WorkflowState | null = null;

  onWorkflowStateChanged(newState: WorkflowState): void {
    this.latestState = newState;
  }
}

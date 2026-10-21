import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { toSignal } from '@angular/core/rxjs-interop';
import { WorkflowTabsComponent } from '../../components/workflow-tabs/workflow-tabs';
import { CustomWorkflowService, CustomWfDmnDetail } from '../../../../core/services/custom-workflow.service';

/**
 * Decisions tab displaying deployed DMN decision tables from the backend.
 */
@Component({
  selector: 'app-custom-decisions',
  imports: [MatCardModule, MatIconModule, MatChipsModule, WorkflowTabsComponent, DatePipe],
  template: `
    <div class="page">
      <app-workflow-tabs></app-workflow-tabs>

      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-card-title>Published DMN Decisions</mat-card-title>
          <mat-card-subtitle>All deployed decision tables from the DMN registry</mat-card-subtitle>
        </mat-card-header>

        <mat-card-content>
          @if (dmns().length === 0) {
            <div class="empty-state">No published DMN definitions found.</div>
          } @else {
            <div class="decisions-grid">
              @for (dmn of dmns(); track dmn.id) {
                <mat-card class="dmn-card">
                  <mat-card-header>
                    <mat-card-title>{{ dmn.name }}</mat-card-title>
                    <mat-card-subtitle>{{ dmn.dmnKey }} · v{{ dmn.version }}</mat-card-subtitle>
                  </mat-card-header>
                  <mat-card-content>
                    <div class="dmn-preview">
                      <p><strong>Namespace:</strong> {{ dmn.namespace }}</p>
                      <p><strong>Status:</strong> {{ dmn.active ? 'Active' : 'Inactive' }}</p>
                      <p><strong>Deployed:</strong> {{ dmn.deployedAt | date: 'medium' }}</p>
                      <div class="decision-ids">
                        <strong>Decision IDs:</strong>
                        <mat-chip-set>
                          @for (id of dmn.decisionIds; track id) {
                            <mat-chip>{{ id }}</mat-chip>
                          }
                        </mat-chip-set>
                      </div>
                    </div>
                  </mat-card-content>
                </mat-card>
              }
            </div>
          }
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [
    `
      .page {
        padding: 16px 24px 32px;
      }
      .decisions-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 24px;
      }
      .dmn-card {
        height: 100%;
      }
      .dmn-preview {
        color: #55606e;
      }
      .dmn-preview p {
        margin: 4px 0;
      }
      .decision-ids {
        margin-top: 8px;
      }
      .empty-state {
        color: #55606e;
        padding: 16px;
      }
    `,
  ],
})

export class CustomDecisionsPage {
  private readonly svc = inject(CustomWorkflowService);
  protected readonly dmns = toSignal(this.svc.listDmns(), { initialValue: [] as CustomWfDmnDetail[] });
}
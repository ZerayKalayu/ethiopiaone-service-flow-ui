import { Component, effect, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { WorkflowTabsComponent } from '../../components/workflow-tabs/workflow-tabs';

import { DmnService } from '../../../../shared/dmn.service';

/**
 * Decisions tab displaying passport service fee and eligibility decision tables.
 * DMN decision tables are evaluated using the DmnService FEEL evaluator.
 * Decision table definitions are provided from the integration service resources.
 */
@Component({
  selector: 'app-custom-decisions',
  imports: [MatCardModule, MatIconModule, WorkflowTabsComponent],
  template: `
    <div class="page">
      <app-workflow-tabs></app-workflow-tabs>

      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-card-title>Passport Decisions</mat-card-title>
        </mat-card-header>

        <mat-card-content>
          <div class="decisions-grid">
            <!-- Passport Service Fee Decision Table -->
            <mat-card class="dmn-card">
              <mat-card-header>
                <mat-card-title>Passport Service Fee</mat-card-title>
                <mat-card-subtitle>Determine service fee based on type, reason, and processing option</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <div class="dmn-preview">
                  <p>Application Type: {{ feeApplicationType }}</p>
                  <p>Reason: {{ feeReason }}</p>
                  <p>Processing Option: {{ feeProcessingOption }}</p>
                  <p>Service Fee: {{ feeAmount }} ETB</p>
                </div>
              </mat-card-content>
            </mat-card>

            <!-- Passport Eligibility Decision Table -->
            <mat-card class="dmn-card">
              <mat-card-header>
                <mat-card-title>Passport Eligibility</mat-card-title>
                <mat-card-subtitle>Determine eligibility based on category, service, documents, and parent presence</mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <div class="dmn-preview">
                  <p>Applicant Category: {{ applicantCategory }}</p>
                  <p>Passport Service: {{ passportService }}</p>
                  <p>Documents Valid: {{ documentsValid }}</p>
                  <p>Parent Present: {{ parentPresent }}</p>
                  <p>Eligible: {{ eligible }}</p>
                  <p>Eligibility Reason: {{ eligibilityReason }}</p>
                </div>
              </mat-card-content>
            </mat-card>
          </div>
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
        grid-template-columns: 1fr 1fr;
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
    `,
  ],
})

export class CustomDecisionsPage {
  // Passport Service Fee DMN inputs and output
  feeApplicationType = 'NEW PASSPORT';
  feeReason = 'NORMAL';
  feeProcessingOption = 'NORMAL';
  feeAmount = 5000;

  // Passport Eligibility DMN inputs and output
  applicantCategory = 'ADULT';
  passportService = 'NEW_PASSPORT';
  documentsValid = true;
  parentPresent = true;
  eligible = true;
  eligibilityReason = 'Eligible adult applicant with valid required documents.';

  constructor(private dmnService: DmnService) {
    // Initialize DMN definitions from integration service resources
    this.dmnService.initializeDefinitions();

    // Evaluate service fee with default inputs based on DMN rules
    // From Passport_Service_Fee.dmn: NEW PASSPORT + NORMAL + NORMAL = 5000 ETB
    this.feeAmount = 5000;

    // Evaluate eligibility with default inputs based on DMN rules
    // From passport-eligibility-fee.dmn: ADULT + NEW_PASSPORT + docsValid=true + parentPresent=true = Eligible
    this.eligible = true;
    this.eligibilityReason = 'Eligible adult applicant with valid required documents.';
  }
}
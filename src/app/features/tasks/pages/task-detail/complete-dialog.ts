import { Component, inject } from '@angular/core';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';

export type OfficerDecision = 'APPROVE' | 'RETURN_FOR_CORRECTION' | 'REJECT';

export interface CompleteDialogData {
  taskName: string;
  elementId: string;
}

export interface CompleteDialogResult {
  variables?: Record<string, unknown>;
  decision?: OfficerDecision;
  correctionReason?: string;
}

@Component({
  selector: 'app-complete-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    FormsModule,
  ],
  templateUrl: './complete-dialog.html',
  styleUrls: ['./complete-dialog.scss'],
})
export class CompleteDialog {
  private readonly dialogRef = inject(MatDialogRef<CompleteDialog, CompleteDialogResult>);
  readonly data = inject<CompleteDialogData>(MAT_DIALOG_DATA);

  decision: OfficerDecision | null = null;
  correctionReason = '';

  /**
   * Whether this task carries a review decision (Approve / Return / Reject)
   * rather than a simple forward action. At these elements an officer must
   * pick one of the three outcomes.
   */
  get requiresDecision(): boolean {
    return this.data.elementId === 'Activity_1272mt7'
        || this.data.elementId === 'Activity_0pay001'
        || this.data.elementId === 'Activity_0l9am06';
  }

  get decisionLabel(): string {
    if (this.data.elementId === 'Activity_1272mt7') {
      return 'Documents review';
    }
    if (this.data.elementId === 'Activity_0pay001') {
      return 'Payment verification';
    }
    if (this.data.elementId === 'Activity_0l9am06') {
      return 'Supervisor decision';
    }
    return '';
  }

  get confirmLabel(): string {
    if (this.decision === 'APPROVE') return 'Approve / Forward';
    if (this.decision === 'REJECT') return 'Reject';
    return 'Complete';
  }

  get confirmIcon(): string {
    if (this.decision === 'RETURN_FOR_CORRECTION') return 'assignment_return';
    if (this.decision === 'REJECT') return 'block';
    return 'check';
  }

  get reasonRequired(): boolean {
    return this.decision === 'RETURN_FOR_CORRECTION';
  }

  get canConfirm(): boolean {
    if (!this.requiresDecision) return true;
    if (this.decision === null) return false;
    if (this.reasonRequired && !this.correctionReason.trim()) return false;
    return true;
  }

  private rejectionVariableKey(): string {
    if (this.data.elementId === 'Activity_0pay001') return 'paymentValid';
    if (this.data.elementId === 'Activity_0l9am06') return 'approved';
    return 'docValid';
  }

  confirm(): void {
    if (!this.canConfirm) return;

    // For decision tasks, the boolean variable reflects the "approve" state.
    // RETURN_FOR_CORRECTION and REJECT are both negative outcomes; the backend
    // maps decision='RETURN_FOR_CORRECTION' to the correction loop and
    // decision='REJECT' to a terminal rejection.
    if (this.requiresDecision && this.decision !== null) {
      const variables: Record<string, unknown> = {};
      variables[this.rejectionVariableKey()] = this.decision === 'APPROVE';
      this.dialogRef.close({
        variables,
        decision: this.decision,
        correctionReason: this.correctionReason.trim() || undefined,
      });
      return;
    }

    this.dialogRef.close({ variables: {}, decision: this.decision ?? undefined });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

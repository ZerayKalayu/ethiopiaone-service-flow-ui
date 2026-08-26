import { Component, inject } from '@angular/core';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { FormsModule } from '@angular/forms';

export interface CompleteDialogData {
  taskName: string;
  elementId: string;
}

export interface CompleteDialogResult {
  variables?: Record<string, unknown>;
}

@Component({
  selector: 'app-complete-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatRadioModule,
    FormsModule,
  ],
  templateUrl: './complete-dialog.html',
  styleUrls: ['./complete-dialog.scss'],
})
export class CompleteDialog {
  private readonly dialogRef = inject(MatDialogRef<CompleteDialog, CompleteDialogResult>);
  readonly data = inject<CompleteDialogData>(MAT_DIALOG_DATA);

  decision: boolean | null = null;

  get requiresDecision(): boolean {
    return this.data.elementId === 'Activity_1272mt7'
        || this.data.elementId === 'Activity_0pay001'
        || this.data.elementId === 'Activity_0l9am06';
  }

  get decisionLabel(): string {
    if (this.data.elementId === 'Activity_1272mt7') {
      return 'Documents valid?';
    }
    if (this.data.elementId === 'Activity_0pay001') {
      return 'Payment verified?';
    }
    if (this.data.elementId === 'Activity_0l9am06') {
      return 'Approve application?';
    }
    return '';
  }

  get positiveLabel(): string {
    if (this.data.elementId === 'Activity_1272mt7') return 'Valid';
    if (this.data.elementId === 'Activity_0pay001') return 'Valid';
    if (this.data.elementId === 'Activity_0l9am06') return 'Approve';
    return 'Yes';
  }

  get negativeLabel(): string {
    if (this.data.elementId === 'Activity_1272mt7') return 'Invalid';
    if (this.data.elementId === 'Activity_0pay001') return 'Invalid';
    if (this.data.elementId === 'Activity_0l9am06') return 'Reject';
    return 'No';
  }

  confirm(): void {
    const variables: Record<string, unknown> = {};
    if (this.data.elementId === 'Activity_1272mt7') {
      variables['docValid'] = this.decision === true;
    } else if (this.data.elementId === 'Activity_0pay001') {
      variables['paymentValid'] = this.decision === true;
    } else if (this.data.elementId === 'Activity_0l9am06') {
      variables['approved'] = this.decision === true;
    }
    this.dialogRef.close({ variables });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

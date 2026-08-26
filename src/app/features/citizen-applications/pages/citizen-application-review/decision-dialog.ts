import { Component, inject } from '@angular/core';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';

import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';

export interface DecisionDialogData {
  decision: 'approve' | 'reject';
  referenceNumber: string;
  currentStatus: string;
}

@Component({
  selector: 'app-decision-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule,
    StatusBadge,
  ],
  templateUrl: './decision-dialog.html',
  styleUrls: ['./decision-dialog.scss'],
})
export class DecisionDialog {
  private readonly dialogRef = inject(MatDialogRef<DecisionDialog>);
  readonly data = inject<DecisionDialogData>(MAT_DIALOG_DATA);

  comment = '';

  confirm(): void {
    if (this.data.decision === 'reject' && !this.comment.trim()) return;
    this.dialogRef.close(this.comment.trim());
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

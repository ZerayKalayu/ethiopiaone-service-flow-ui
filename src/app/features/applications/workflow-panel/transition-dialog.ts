import { Component, inject } from '@angular/core';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';

import { AllowedTransition, WorkflowState } from '../../../core/models/workflow.model';
import { StatusLabelPipe } from '../../../shared/pipes/status-label.pipe';

export interface TransitionDialogData {
  transition: AllowedTransition;
  state: WorkflowState;
}

@Component({
  selector: 'app-transition-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule,
    StatusLabelPipe,
  ],
  templateUrl: './transition-dialog.html',
  styleUrls: ['./transition-dialog.scss'],
})
export class TransitionDialog {
  private readonly dialogRef = inject(MatDialogRef<TransitionDialog>);
  readonly data = inject<TransitionDialogData>(MAT_DIALOG_DATA);

  comment = '';

  confirm(): void {
    const { transition } = this.data;
    if (transition.requiresComment && !this.comment.trim()) return;
    this.dialogRef.close(this.comment.trim());
  }

  cancel(): void {
    this.dialogRef.close();
  }
}

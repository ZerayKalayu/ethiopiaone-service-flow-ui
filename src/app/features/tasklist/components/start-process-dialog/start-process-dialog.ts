import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { TasklistProcess } from '../../../../core/models/custom-workflow.model';

export interface StartProcessDialogData {
  process: TasklistProcess;
}

export interface StartProcessDialogResult {
  variables: Record<string, unknown>;
  businessKey: string;
}

/**
 * Tasklist "Start process" dialog: optional business key + a start-variables
 * JSON editor. The custom engine cannot render Camunda Forms, so processes
 * flagged as requiring form input are started with variables entered here.
 */
@Component({
  selector: 'app-start-process-dialog',
  imports: [
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './start-process-dialog.html',
  styleUrls: ['./start-process-dialog.scss'],
})
export class StartProcessDialog {
  private readonly dialogRef = inject(MatDialogRef<StartProcessDialog, StartProcessDialogResult>);
  readonly data = inject<StartProcessDialogData>(MAT_DIALOG_DATA);

  businessKey = '';
  variablesJson = '';
  readonly variablesPlaceholder = '{ "type": "new", "amount": 0 }';

  /** Returns parsed JSON variables, or null when the textarea holds invalid/non-object JSON. */
  parseVariables(): Record<string, unknown> | null {
    const text = this.variablesJson.trim();
    if (!text) {
      return {};
    }
    try {
      const parsed = JSON.parse(text);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }
      return parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  get variablesInvalid(): boolean {
    return this.variablesJson.trim() !== '' && this.parseVariables() === null;
  }

  confirm(): void {
    const variables = this.parseVariables();
    if (variables === null) {
      return;
    }
    this.dialogRef.close({ variables, businessKey: this.businessKey.trim() });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
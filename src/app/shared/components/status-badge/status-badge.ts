import { Component, computed, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-status-badge',
  imports: [MatChipsModule, MatIconModule, UpperCasePipe],
  templateUrl: './status-badge.html',
  styleUrls: ['./status-badge.scss'],
})
export class StatusBadge {
  readonly status = input.required<string>();

  protected readonly meta = computed(() => {
    const status = this.status().toUpperCase();
    switch (status) {
      case 'DRAFT':
        return { class: 'draft', icon: 'edit_note' };
      case 'SUBMITTED':
        return { class: 'submitted', icon: 'send' };
      case 'RECEIVED':
        return { class: 'received', icon: 'inbox' };
      case 'UNDER_REVIEW':
        return { class: 'under-review', icon: 'fact_check' };
      case 'APPROVED':
        return { class: 'approved', icon: 'check_circle' };
      case 'REJECTED':
        return { class: 'rejected', icon: 'cancel' };
      case 'COMPLETED':
        return { class: 'completed', icon: 'verified' };
      case 'CANCELLED':
        return { class: 'cancelled', icon: 'block' };
      case 'CREATED':
        return { class: 'info', icon: 'add_circle' };
      case 'ASSIGNED':
        return { class: 'warning', icon: 'person' };
      default:
        return { class: '', icon: 'help_outline' };
    }
  });
}

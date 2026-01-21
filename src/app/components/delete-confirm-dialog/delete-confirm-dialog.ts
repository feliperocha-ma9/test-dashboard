import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestNode } from '../../services/api';

@Component({
  selector: 'app-delete-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './delete-confirm-dialog.html',
  styleUrl: './delete-confirm-dialog.css'
})
export class DeleteConfirmDialog {
  node = input.required<TestNode>();
  close = output<void>();
  confirmed = output<void>();

  onConfirm() {
    this.confirmed.emit();
  }

  onCancel() {
    this.close.emit();
  }
}

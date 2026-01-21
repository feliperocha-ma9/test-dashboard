import { Component, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TestNode } from '../../services/api';

@Component({
  selector: 'app-delete-group-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './delete-group-dialog.html',
  styleUrl: './delete-group-dialog.css'
})
export class DeleteGroupDialog {
  node = input.required<TestNode>();
  close = output<void>();
  confirmed = output<void>();

  confirmName = signal('');
  isVerifying = signal(false);

  isValid = computed(() => {
    return this.confirmName().trim() === this.node().name;
  });

  onCancel() {
    this.close.emit();
  }

  onConfirm() {
    if (this.isValid()) {
      this.isVerifying.set(true);
      this.confirmed.emit();
    }
  }
}

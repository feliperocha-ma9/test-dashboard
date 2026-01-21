import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestNode } from '../../services/api';

@Component({
  selector: 'app-save-record-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './save-record-dialog.html',
  styleUrl: './save-record-dialog.css'
})
export class SaveRecordDialog {
  node = input.required<TestNode>();
  close = output<void>();
  confirmed = output<'save' | 'discard'>();

  onSave() {
    this.confirmed.emit('save');
  }

  onDiscard() {
    this.confirmed.emit('discard');
  }

  onCancel() {
    this.close.emit();
  }
}

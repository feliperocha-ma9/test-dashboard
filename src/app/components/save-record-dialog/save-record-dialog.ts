import { Component, Input, Output, EventEmitter } from '@angular/core';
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
  @Input() node!: TestNode;
  @Output() close = new EventEmitter<void>();
  @Output() confirmed = new EventEmitter<'save' | 'discard'>();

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

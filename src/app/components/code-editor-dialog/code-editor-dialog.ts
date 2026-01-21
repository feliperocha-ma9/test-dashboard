import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, TestNode } from '../../services/api';

@Component({
  selector: 'app-code-editor-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './code-editor-dialog.html',
  styleUrl: './code-editor-dialog.css'
})
export class CodeEditorDialog implements OnInit {
  @Input() node!: TestNode;
  @Output() close = new EventEmitter<void>();
  @Output() saved = new EventEmitter<void>();

  content = '';
  isSaving = false;
  isLoading = true;
  error = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.loadContent();
  }

  loadContent() {
    this.isLoading = true;
    this.api.getFileContent(this.node.path).subscribe({
      next: (res) => {
        this.content = res.content;
        this.isLoading = false;
      },
      error: (err) => {
        this.error = 'Falha ao carregar o conteúdo do arquivo';
        this.isLoading = false;
      }
    });
  }

  onSave() {
    this.isSaving = true;
    this.api.saveFileContent(this.node.path, this.content).subscribe({
      next: () => {
        this.isSaving = false;
        this.saved.emit();
      },
      error: (err) => {
        this.error = 'Falha ao salvar o arquivo';
        this.isSaving = false;
      }
    });
  }

  onCancel() {
    this.close.emit();
  }
}

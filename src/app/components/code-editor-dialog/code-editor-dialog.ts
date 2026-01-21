import { Component, OnInit, signal, input, output } from '@angular/core';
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
  node = input.required<TestNode>();
  close = output<void>();
  saved = output<void>();

  content = signal('');
  isSaving = signal(false);
  isLoading = signal(true);
  error = signal('');

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.loadContent();
  }

  loadContent() {
    this.isLoading.set(true);
    this.api.getFileContent(this.node().path).subscribe({
      next: (res) => {
        this.content.set(res.content);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set('Falha ao carregar o conteúdo do arquivo');
        this.isLoading.set(false);
      }
    });
  }

  onSave() {
    this.isSaving.set(true);
    this.api.saveFileContent(this.node().path, this.content()).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.saved.emit();
      },
      error: (err) => {
        this.error.set('Falha ao salvar o arquivo');
        this.isSaving.set(false);
      }
    });
  }

  onCancel() {
    this.close.emit();
  }
}

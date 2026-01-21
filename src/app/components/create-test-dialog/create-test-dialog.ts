import { Component, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, TestNode } from '../../services/api';

@Component({
  selector: 'app-create-test-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create-test-dialog.html',
  styleUrl: './create-test-dialog.css'
})
export class CreateTestDialog implements OnInit {
  @Output() close = new EventEmitter<void>();
  @Output() created = new EventEmitter<void>();

  name = '';
  group = '';
  isCreating = false;
  error = '';
  existingGroups: string[] = [];
  showNewGroup = false;
  recordActions = true;

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getTests().subscribe(nodes => {
      this.existingGroups = this.extractDirectories(nodes);
      console.log('Existing groups:', this.existingGroups);
      if (this.existingGroups.length === 0) {
        this.showNewGroup = true;
      }
    });
  }

  extractDirectories(nodes: TestNode[], parentPath = ''): string[] {
    let dirs: string[] = [];
    for (const node of nodes) {
      if (node.type === 'directory') {
        const fullPath = parentPath ? `${parentPath}/${node.name}` : node.name;
        dirs.push(fullPath);
        if (node.children) {
          dirs = [...dirs, ...this.extractDirectories(node.children, fullPath)];
        }
      }
    }
    return dirs;
  }

  get fileName(): string {
    if (!this.name) return '';
    const snake = this.name.trim().toLowerCase().replace(/\s+/g, '_');
    return `${snake}.spec.ts`;
  }
// ... rest of the class can remain or be restated. 
// I'll restate the methods to be safe.
  onCreate() {
    if (!this.name) return;
    
    this.isCreating = true;
    this.error = '';

    this.api.createTest(this.name, this.group, this.recordActions).subscribe({
      next: () => {
        this.isCreating = false;
        this.created.emit();
      },
      error: (err) => {
        this.isCreating = false;
        this.error = err.error?.error || 'Falha ao criar teste';
      }
    });
  }

  onCancel() {
    this.close.emit();
  }
}

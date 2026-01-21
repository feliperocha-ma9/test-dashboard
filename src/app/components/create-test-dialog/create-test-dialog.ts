import { Component, OnInit, signal, computed, output } from '@angular/core';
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
  close = output<void>();
  created = output<void>();

  name = signal('');
  group = signal('');
  isCreating = signal(false);
  error = signal('');
  existingGroups = signal<string[]>([]);
  showNewGroup = signal(false);
  recordActions = signal(true);

  fileName = computed(() => {
    const n = this.name().trim();
    if (!n) return '';
    return `${n.toLowerCase().replace(/\s+/g, '_')}.spec.ts`;
  });

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getTests().subscribe(nodes => {
      const groups = this.extractDirectories(nodes);
      this.existingGroups.set(groups);
      if (groups.length === 0) {
        this.showNewGroup.set(true);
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

  onCreate() {
    if (!this.name()) return;
    
    this.isCreating.set(true);
    this.error.set('');

    this.api.createTest(this.name(), this.group(), this.recordActions()).subscribe({
      next: () => {
        this.isCreating.set(false);
        this.created.emit();
      },
      error: (err) => {
        this.isCreating.set(false);
        this.error.set(err.error?.error || 'Falha ao criar teste');
      }
    });
  }

  onCancel() {
    this.close.emit();
  }
}

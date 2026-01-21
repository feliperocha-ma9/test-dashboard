import { Component, OnInit, OnDestroy, signal, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { lastValueFrom, Observable } from 'rxjs';
import { TestList } from '../test-list/test-list';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';
import { CodeEditorDialog } from '../code-editor-dialog/code-editor-dialog';
import { DeleteConfirmDialog } from '../delete-confirm-dialog/delete-confirm-dialog';
import { DeleteGroupDialog } from '../delete-group-dialog/delete-group-dialog';
import { SaveRecordDialog } from '../save-record-dialog/save-record-dialog';
import { VariablesPanel } from '../variables-panel/variables-panel';
import { ApiService, TestNode } from '../../services/api';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, TestList, CreateTestDialog, CodeEditorDialog, DeleteConfirmDialog, DeleteGroupDialog, SaveRecordDialog, VariablesPanel],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {
  tests = signal<TestNode[]>([]);
  searchTerm = signal('');
  selectedGroups = signal<string[]>([]);
  showGroupDropdown = signal(false);
  isHeadless = signal(true);
  showCreateDialog = signal(false);
  showCodeEditor = signal(false);
  showDeleteDialog = signal(false);
  showDeleteGroupDialog = signal(false);
  showSaveRecordDialog = signal(false);
  showVariablesPanel = signal(false);
  selectedNodeForEdit = signal<TestNode | null>(null);
  nodeToDelete = signal<TestNode | null>(null);
  groupToDelete = signal<TestNode | null>(null);
  recordingNode = signal<TestNode | null>(null);
  currentRecordingId = signal<string | null>(null);
  runningCount = signal(0);
  isDark = signal(false);
  pollingInterval: any;

  isRunningAny = computed(() => this.runningCount() > 0);

  groups = computed(() => {
    const groupSet = new Set<string>();
    const walk = (items: TestNode[]) => {
      items.forEach(node => {
        if (node.type === 'directory') {
          groupSet.add(node.name);
          if (node.children) walk(node.children);
        }
      });
    };
    walk(this.tests());
    return Array.from(groupSet).sort();
  });

  filteredTests = computed(() => {
    let result = this.tests();
    const groupsVal = this.selectedGroups();
    const searchVal = this.searchTerm().toLowerCase();
    
    // Group filter
    if (groupsVal.length > 0) {
      result = result.filter(n => groupsVal.includes(n.name));
    }

    // Keyword search
    if (searchVal) {
      const filterNodes = (nodes: TestNode[]): TestNode[] => {
        return nodes.map(node => {
          if (node.type === 'file') {
            return node.name.toLowerCase().includes(searchVal) ? node : null;
          } else {
            const children = filterNodes(node.children || []);
            if (children.length > 0 || node.name.toLowerCase().includes(searchVal)) {
              return { ...node, children };
            }
            return null;
          }
        }).filter(n => n !== null) as TestNode[];
      };
      result = filterNodes(result);
    }

    return result;
  });

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.refreshTests();
    this.initTheme();
  }

  private initTheme() {
    const savedTheme = localStorage.getItem('test-runner-theme');
    if (savedTheme) {
      this.isDark.set(savedTheme === 'dark');
    } else {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.isDark.set(prefersDark);
    }
    this.applyTheme();
  }

  toggleTheme() {
    this.isDark.update(d => !d);
    localStorage.setItem('test-runner-theme', this.isDark() ? 'dark' : 'light');
    this.applyTheme();
  }

  private applyTheme() {
    if (this.isDark()) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
  }

  ngOnDestroy() {
    if (this.pollingInterval) clearInterval(this.pollingInterval);
  }

  refreshTests() {
    this.api.getTests().subscribe({
      next: (tests) => {
        this.tests.set(tests);
      },
      error: (err) => {
        console.error('Failed to load tests:', err);
      }
    });
  }

  onTestSelected(test: TestNode) {
    console.log('Test selected:', test);
  }

  async onRunTest(test: TestNode) {
    await this.runTestCore(test);
  }

  private async runTestCore(test: TestNode) {
    test.isQueued = false;
    test.isRunning = true;
    this.runningCount.update(c => c + 1);
    
    try {
      const result = await lastValueFrom(this.api.runTest(test.path, this.isHeadless()));
      test.isRunning = false;
      test.status = result.passed ? 'passed' : 'failed';
      test.logs = result.output;
      test.lastRun = new Date().toISOString();
    } catch (err: any) {
      test.isRunning = false;
      test.status = 'failed';
      test.logs = 'Fatal error: ' + err.message;
    } finally {
      this.runningCount.update(c => c - 1);
    }
  }

  onFilter(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  toggleGroup(group: string, event: Event) {
    event.stopPropagation();
    this.selectedGroups.update(groups => {
      if (groups.includes(group)) {
        return groups.filter(g => g !== group);
      } else {
        return [...groups, group];
      }
    });
  }

  toggleGroupDropdown(event: Event) {
    event.stopPropagation();
    this.showGroupDropdown.update(v => !v);
  }

  clearGroups(event: Event) {
    event.stopPropagation();
    this.selectedGroups.set([]);
  }

  async onRunGroup(groupNode: TestNode) {
    const files: TestNode[] = [];
    const collect = (node: TestNode) => {
      if (node.type === 'file') files.push(node);
      else if (node.children) node.children.forEach(c => collect(c));
    };
    collect(groupNode);
    
    if (this.isHeadless()) {
      files.forEach(file => this.runTestCore(file));
    } else {
      files.forEach(f => f.isQueued = true);
      for (const file of files) {
        await this.runTestCore(file);
      }
    }
  }

  async onRunAll() {
    const files: TestNode[] = [];
    const collect = (nodes: TestNode[]) => {
      nodes.forEach(n => {
        if (n.type === 'file') files.push(n);
        else if (n.children) collect(n.children);
      });
    };
    collect(this.tests());
    
    if (this.isHeadless()) {
      files.forEach(file => this.runTestCore(file));
    } else {
      files.forEach(f => f.isQueued = true);
      for (const file of files) {
        await this.runTestCore(file);
      }
    }
  }

  onDeleteTest(node: TestNode) {
    this.nodeToDelete.set(node);
    this.showDeleteDialog.set(true);
  }

  onConfirmDelete() {
    const node = this.nodeToDelete();
    if (!node) return;
    
    this.api.deleteTest(node.path).subscribe({
      next: () => {
        this.showDeleteDialog.set(false);
        this.nodeToDelete.set(null);
        this.refreshTests();
      },
      error: (err) => {
        console.error('Delete failed:', err);
        alert('Falha ao excluir teste: ' + (err.error?.error || err.message));
        this.showDeleteDialog.set(false);
        this.nodeToDelete.set(null);
      }
    });
  }

  onRecordTest(node: TestNode) {
    this.api.editTest(node.path).subscribe({
      next: (res) => {
        console.log('Record mode started, ID:', res.recordingId);
        this.currentRecordingId.set(res.recordingId);
        this.recordingNode.set(node);
        this.startRecordingPoll(res.recordingId);
      },
      error: (err) => {
        console.error('Record failed:', err);
        alert('Falha ao iniciar o modo de gravação: ' + (err.error?.error || err.message));
      }
    });
  }

  startRecordingPoll(id: string) {
    if (this.pollingInterval) clearInterval(this.pollingInterval);
    
    this.pollingInterval = setInterval(() => {
      this.api.getRecordStatus(id).subscribe({
        next: (res) => {
          if (res.status === 'finished') {
            clearInterval(this.pollingInterval);
            this.showSaveRecordDialog.set(true);
          }
        },
        error: (err) => {
          console.error('Poll failed:', err);
          clearInterval(this.pollingInterval);
        }
      });
    }, 2000);
  }

  onConfirmRecord(action: 'save' | 'discard') {
    const id = this.currentRecordingId();
    if (!id) return;

    this.api.confirmRecord(id, action).subscribe({
      next: () => {
        this.showSaveRecordDialog.set(false);
        this.currentRecordingId.set(null);
        this.recordingNode.set(null);
        this.refreshTests();
      },
      error: (err) => {
        console.error('Confirm record failed:', err);
        alert('Falha ao finalizar gravação: ' + (err.error?.error || err.message));
        this.showSaveRecordDialog.set(false);
      }
    });
  }

  onEditCodeTest(node: TestNode) {
    this.selectedNodeForEdit.set(node);
    this.showCodeEditor.set(true);
  }

  onCodeSaved() {
    this.showCodeEditor.set(false);
    this.selectedNodeForEdit.set(null);
    this.refreshTests();
  }

  onCloseCodeEditor() {
    this.showCodeEditor.set(false);
    this.selectedNodeForEdit.set(null);
  }

  onDeleteGroup(node: TestNode) {
    this.groupToDelete.set(node);
    this.showDeleteGroupDialog.set(true);
  }

  onConfirmDeleteGroup() {
    const node = this.groupToDelete();
    if (!node) return;

    this.api.deleteGroup(node.path).subscribe({
      next: () => {
        this.showDeleteGroupDialog.set(false);
        this.groupToDelete.set(null);
        this.refreshTests();
      },
      error: (err) => {
        console.error('Delete group failed:', err);
        alert('Falha ao excluir grupo: ' + (err.error?.error || err.message));
        this.showDeleteGroupDialog.set(false);
        this.groupToDelete.set(null);
      }
    });
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.showGroupDropdown.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closeTopMostOverlay();
  }

  private closeTopMostOverlay() {
    // 1. Dropdowns (most transient)
    if (this.showGroupDropdown()) {
      this.showGroupDropdown.set(false);
      return;
    }

    // 2. Variables Panel (often overlays dialogs)
    if (this.showVariablesPanel()) {
      this.showVariablesPanel.set(false);
      return;
    }

    // 3. Temporary Dialogs/Confirmation
    if (this.showSaveRecordDialog()) {
      this.showSaveRecordDialog.set(false);
      this.recordingNode.set(null);
      return;
    }

    if (this.showDeleteDialog()) {
      this.showDeleteDialog.set(false);
      this.nodeToDelete.set(null);
      return;
    }

    if (this.showDeleteGroupDialog()) {
      this.showDeleteGroupDialog.set(false);
      this.groupToDelete.set(null);
      return;
    }

    // 4. Main Dialogs (Editor/Create)
    if (this.showCodeEditor()) {
      this.onCloseCodeEditor();
      return;
    }

    if (this.showCreateDialog()) {
      this.showCreateDialog.set(false);
      return;
    }
  }
}

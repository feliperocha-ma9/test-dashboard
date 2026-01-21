import { Component, OnInit, OnDestroy, signal, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Sidebar } from '../sidebar/sidebar';
import { TestList } from '../test-list/test-list';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';
import { CodeEditorDialog } from '../code-editor-dialog/code-editor-dialog';
import { DeleteConfirmDialog } from '../delete-confirm-dialog/delete-confirm-dialog';
import { SaveRecordDialog } from '../save-record-dialog/save-record-dialog';
import { VariablesPanel } from '../variables-panel/variables-panel';
import { ApiService, TestNode } from '../../services/api';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, Sidebar, TestList, CreateTestDialog, CodeEditorDialog, DeleteConfirmDialog, SaveRecordDialog, VariablesPanel],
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
  showSaveRecordDialog = signal(false);
  showVariablesPanel = signal(false);
  selectedNodeForEdit = signal<TestNode | null>(null);
  nodeToDelete = signal<TestNode | null>(null);
  recordingNode = signal<TestNode | null>(null);
  currentRecordingId = signal<string | null>(null);
  runningCount = signal(0);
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

  onRunTest(test: TestNode) {
    console.log('Running test:', test.path);
    test.isRunning = true;
    this.runningCount.update(c => c + 1);
    
    this.api.runTest(test.path, this.isHeadless()).subscribe({
      next: (result) => {
        console.log('Run result:', result);
        test.isRunning = false;
        test.status = result.passed ? 'passed' : 'failed';
        test.logs = result.output;
        test.lastRun = new Date().toISOString();
        
        this.runningCount.update(c => c - 1);
      },
      error: (err) => {
        console.error('Run failed:', err);
        test.isRunning = false;
        test.status = 'failed';
        test.logs = 'Fatal error: ' + err.message;
        
        this.runningCount.update(c => c - 1);
      }
    });
  }

  onFilter(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onGroupFilterChange(event: any) {
    // Legacy method, removing in favor of toggleGroup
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

  onRunGroup(groupNode: TestNode) {
    const runNodes = (node: TestNode) => {
      if (node.type === 'file') {
        this.onRunTest(node);
      } else if (node.children) {
        node.children.forEach(child => runNodes(child));
      }
    };
    runNodes(groupNode);
  }

  onRunAll() {
    this.tests().forEach(node => {
      this.onRunGroup(node);
    });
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

  @HostListener('document:click')
  onDocumentClick() {
    this.showGroupDropdown.set(false);
  }
}

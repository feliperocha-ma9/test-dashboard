import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Sidebar } from '../sidebar/sidebar';
import { TestList } from '../test-list/test-list';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';
import { CodeEditorDialog } from '../code-editor-dialog/code-editor-dialog';
import { DeleteConfirmDialog } from '../delete-confirm-dialog/delete-confirm-dialog';
import { SaveRecordDialog } from '../save-record-dialog/save-record-dialog';
import { ApiService, TestNode } from '../../services/api';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, Sidebar, TestList, CreateTestDialog, CodeEditorDialog, DeleteConfirmDialog, SaveRecordDialog],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {
  tests: TestNode[] = [];
  filteredTests: TestNode[] = [];
  groups: string[] = [];
  searchTerm: string = '';
  selectedGroup: string = '';
  isRunningAny: boolean = false;
  isHeadless: boolean = true;
  showCreateDialog = false;
  showCodeEditor = false;
  showDeleteDialog = false;
  showSaveRecordDialog = false;
  selectedNodeForEdit: TestNode | null = null;
  nodeToDelete: TestNode | null = null;
  recordingNode: TestNode | null = null;
  currentRecordingId: string | null = null;
  pollingInterval: any;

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
        this.tests = tests;
        this.extractGroups(tests);
        this.applyFilters();
      },
      error: (err) => {
        console.error('Failed to load tests:', err);
      }
    });
  }

  extractGroups(nodes: TestNode[]) {
    const groupSet = new Set<string>();
    const walk = (items: TestNode[]) => {
      items.forEach(node => {
        if (node.type === 'directory') {
          groupSet.add(node.name);
          if (node.children) walk(node.children);
        }
      });
    };
    walk(nodes);
    this.groups = Array.from(groupSet).sort();
  }

  onTestSelected(test: TestNode) {
    console.log('Test selected:', test);
  }

  runningCount = 0;

  onRunTest(test: TestNode) {
    console.log('Running test:', test.path);
    test.isRunning = true;
    this.runningCount++;
    this.isRunningAny = true;
    
    this.api.runTest(test.path, this.isHeadless).subscribe({
      next: (result) => {
        console.log('Run result:', result);
        test.isRunning = false;
        test.status = result.passed ? 'passed' : 'failed';
        test.logs = result.output;
        test.lastRun = new Date().toISOString();
        
        this.runningCount--;
        this.isRunningAny = this.runningCount > 0;
        // No longer calling refreshTests() to avoid UI reset
      },
      error: (err) => {
        console.error('Run failed:', err);
        test.isRunning = false;
        test.status = 'failed';
        test.logs = 'Fatal error: ' + err.message;
        
        this.runningCount--;
        this.isRunningAny = this.runningCount > 0;
      }
    });
  }

  onFilter(event: Event) {
    this.searchTerm = (event.target as HTMLInputElement).value.toLowerCase();
    this.applyFilters();
  }

  onGroupFilterChange(event: any) {
    this.selectedGroup = event.target.value;
    this.applyFilters();
  }

  applyFilters() {
    let result = this.tests;
    
    // Group filter
    if (this.selectedGroup) {
      // Find the folder node or filter by path prefix
      result = this.tests.filter(n => n.name === this.selectedGroup);
    }

    // Keyword search
    if (this.searchTerm) {
      const filterNodes = (nodes: TestNode[]): TestNode[] => {
        return nodes.map(node => {
          if (node.type === 'file') {
            return node.name.toLowerCase().includes(this.searchTerm) ? node : null;
          } else {
            const children = filterNodes(node.children || []);
            if (children.length > 0 || node.name.toLowerCase().includes(this.searchTerm)) {
              return { ...node, children };
            }
            return null;
          }
        }).filter(n => n !== null) as TestNode[];
      };
      result = filterNodes(result);
    }

    this.filteredTests = result;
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
    this.tests.forEach(node => {
      this.onRunGroup(node);
    });
  }

  onDeleteTest(node: TestNode) {
    this.nodeToDelete = node;
    this.showDeleteDialog = true;
  }

  onConfirmDelete() {
    if (!this.nodeToDelete) return;
    
    this.api.deleteTest(this.nodeToDelete.path).subscribe({
      next: () => {
        this.showDeleteDialog = false;
        this.nodeToDelete = null;
        this.refreshTests();
      },
      error: (err) => {
        console.error('Delete failed:', err);
        alert('Falha ao excluir teste: ' + (err.error?.error || err.message));
        this.showDeleteDialog = false;
        this.nodeToDelete = null;
      }
    });
  }

  onRecordTest(node: TestNode) {
    this.api.editTest(node.path).subscribe({
      next: (res) => {
        console.log('Record mode started, ID:', res.recordingId);
        this.currentRecordingId = res.recordingId;
        this.recordingNode = node;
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
            this.showSaveRecordDialog = true;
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
    if (!this.currentRecordingId) return;

    this.api.confirmRecord(this.currentRecordingId, action).subscribe({
      next: () => {
        this.showSaveRecordDialog = false;
        this.currentRecordingId = null;
        this.recordingNode = null;
        this.refreshTests();
      },
      error: (err) => {
        console.error('Confirm record failed:', err);
        alert('Falha ao finalizar gravação: ' + (err.error?.error || err.message));
        this.showSaveRecordDialog = false;
      }
    });
  }

  onEditCodeTest(node: TestNode) {
    this.selectedNodeForEdit = node;
    this.showCodeEditor = true;
  }

  onCodeSaved() {
    this.showCodeEditor = false;
    this.selectedNodeForEdit = null;
    this.refreshTests();
  }

  onCloseCodeEditor() {
    this.showCodeEditor = false;
    this.selectedNodeForEdit = null;
  }
}

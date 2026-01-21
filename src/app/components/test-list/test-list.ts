import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestNode } from '../../services/api';

@Component({
  selector: 'app-test-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './test-list.html',
  styleUrl: './test-list.css'
})
export class TestList {
  nodes = input<TestNode[]>([]);
  nodeSelected = output<TestNode>();
  runRequest = output<TestNode>();
  runGroupRequest = output<TestNode>();
  deleteRequest = output<TestNode>();
  deleteGroupRequest = output<TestNode>();
  recordRequest = output<TestNode>();
  editCodeRequest = output<TestNode>();

  expandedPath = signal<Set<string>>(new Set());
  expandedLogs = signal<Set<string>>(new Set());

  toggleExpand(node: TestNode, event: Event) {
    event.stopPropagation();
    if (node.type === 'directory') {
      this.expandedPath.update(set => {
        const newSet = new Set(set);
        if (newSet.has(node.path)) {
          newSet.delete(node.path);
        } else {
          newSet.add(node.path);
        }
        return newSet;
      });
    } else {
      // Toggle logs
      this.expandedLogs.update(set => {
        const newSet = new Set(set);
        if (newSet.has(node.path)) {
          newSet.delete(node.path);
        } else {
          newSet.add(node.path);
        }
        return newSet;
      });
    }
  }

  isExpanded(node: TestNode): boolean {
    return this.expandedPath().has(node.path);
  }

  isLogsExpanded(node: TestNode): boolean {
    return this.expandedLogs().has(node.path);
  }

  onSelect(node: TestNode) {
    if (node.type === 'file') {
      this.nodeSelected.emit(node);
    }
  }

  onRun(node: TestNode, event: Event) {
    event.stopPropagation();
    this.runRequest.emit(node);
  }

  onRunGroup(node: TestNode, event: Event) {
    event.stopPropagation();
    this.runGroupRequest.emit(node);
  }

  onDelete(node: TestNode, event: Event) {
    event.stopPropagation();
    this.deleteRequest.emit(node);
  }

  onDeleteGroup(node: TestNode, event: Event) {
    event.stopPropagation();
    this.deleteGroupRequest.emit(node);
  }

  onRecord(node: TestNode, event: Event) {
    event.stopPropagation();
    this.recordRequest.emit(node);
  }

  onEditCode(node: TestNode, event: Event) {
    event.stopPropagation();
    this.editCodeRequest.emit(node);
  }

  // Forward selection/run from child list
  onChildSelect(node: TestNode) {
    this.nodeSelected.emit(node);
  }

  onChildRun(node: TestNode) {
    this.runRequest.emit(node);
  }

  onChildRunGroup(node: TestNode) {
    this.runGroupRequest.emit(node);
  }

  onChildDelete(node: TestNode) {
    this.deleteRequest.emit(node);
  }

  onChildDeleteGroup(node: TestNode) {
    this.deleteGroupRequest.emit(node);
  }

  onChildRecord(node: TestNode) {
    this.recordRequest.emit(node);
  }

  onChildEditCode(node: TestNode) {
    this.editCodeRequest.emit(node);
  }

  formatDate(dateStr?: string | null): string {
    if (!dateStr) return 'Nunca';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = diff / (1000 * 60 * 60);

    if (hours > 24) {
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    }
    return date.toLocaleTimeString();
  }

  getStatusIcon(status?: string): string {
    switch (status) {
      case 'passed': return '✅';
      case 'failed': return '❌';
      default: return '⚪';
    }
  }

  isAnyRunning(node: TestNode): boolean {
    if (node.isRunning || node.isQueued) return true;
    if (node.children) {
      return node.children.some(child => this.isAnyRunning(child));
    }
    return false;
  }
}

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TestNode } from '../../services/api';

@Component({
  selector: 'app-test-list',
  imports: [CommonModule],
  templateUrl: './test-list.html',
  styleUrl: './test-list.css'
})
export class TestList {
  @Input() nodes: TestNode[] = [];
  @Output() nodeSelected = new EventEmitter<TestNode>();
  @Output() runRequest = new EventEmitter<TestNode>();
  @Output() runGroupRequest = new EventEmitter<TestNode>();
  @Output() deleteRequest = new EventEmitter<TestNode>();

  expandedPath: Set<string> = new Set();
  expandedLogs: Set<string> = new Set(); // For showing logs of a file

  toggleExpand(node: TestNode, event: Event) {
    event.stopPropagation();
    if (node.type === 'directory') {
      if (this.expandedPath.has(node.path)) {
        this.expandedPath.delete(node.path);
      } else {
        this.expandedPath.add(node.path);
      }
    } else {
      // Toggle logs
      if (this.expandedLogs.has(node.path)) {
        this.expandedLogs.delete(node.path);
      } else {
        this.expandedLogs.add(node.path);
      }
    }
  }

  isExpanded(node: TestNode): boolean {
    return this.expandedPath.has(node.path);
  }

  isLogsExpanded(node: TestNode): boolean {
    return this.expandedLogs.has(node.path);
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
    if (confirm(`Are you sure you want to delete "${node.name}"?`)) {
      this.deleteRequest.emit(node);
    }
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

  formatDate(dateStr?: string | null): string {
    if (!dateStr) return 'Never';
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
    if (node.isRunning) return true;
    if (node.children) {
      return node.children.some(child => this.isAnyRunning(child));
    }
    return false;
  }
}

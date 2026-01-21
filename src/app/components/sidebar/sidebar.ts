import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';

@Component({
  selector: 'app-sidebar',
  imports: [CommonModule, CreateTestDialog],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar {
  @Output() testCreated = new EventEmitter<void>();
  
  showCreateDialog = false;
  isDark = false;

  openCreateDialog() {
    this.showCreateDialog = true;
  }

  onTestCreated() {
    this.showCreateDialog = false;
    this.testCreated.emit();
  }

  toggleTheme() {
    this.isDark = !this.isDark;
    if (this.isDark) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
  }

  toSettings() {
    console.log('Settings clicked');
  }
}

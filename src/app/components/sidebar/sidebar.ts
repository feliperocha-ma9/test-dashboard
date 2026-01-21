import { Component, EventEmitter, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';

@Component({
  selector: 'app-sidebar',
  imports: [CommonModule, CreateTestDialog],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar implements OnInit {
  @Output() testCreated = new EventEmitter<void>();
  
  showCreateDialog = false;
  isDark = false;

  ngOnInit() {
    // Check system preference
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.isDark = prefersDark;
    if (this.isDark) {
      document.body.classList.add('dark-theme');
    }
  }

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

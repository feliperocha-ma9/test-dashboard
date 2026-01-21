import { Component, OnInit, signal, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CreateTestDialog } from '../create-test-dialog/create-test-dialog';

@Component({
  selector: 'app-sidebar',
  imports: [CommonModule, CreateTestDialog],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  standalone: true
})
export class Sidebar implements OnInit {
  testCreated = output<void>();
  openVariables = output<void>();
  
  showCreateDialog = signal(false);
  isDark = signal(false);

  ngOnInit() {
    // Load from localStorage or fallback to system preference
    const savedTheme = localStorage.getItem('test-runner-theme');
    if (savedTheme) {
      this.isDark.set(savedTheme === 'dark');
    } else {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.isDark.set(prefersDark);
    }
    this.applyTheme();
  }

  openCreateDialog() {
    this.showCreateDialog.set(true);
  }

  onTestCreated() {
    this.showCreateDialog.set(false);
    this.testCreated.emit();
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

  onVariablesClick() {
    this.openVariables.emit();
  }
}

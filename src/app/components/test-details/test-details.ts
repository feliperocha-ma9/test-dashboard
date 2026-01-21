import { Component, input, signal, effect } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService, TestNode, RunResult } from '../../services/api';

@Component({
  selector: 'app-test-details',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './test-details.html',
  styleUrl: './test-details.css'
})
export class TestDetails {
  test = input<TestNode | null>(null);
  
  result = signal<RunResult | null>(null);
  isRunning = signal(false);
  lastRunTime = signal<Date | null>(null);
  logsExpanded = signal(false);

  private lastPath = '';

  constructor(private api: ApiService) {
    effect(() => {
      // Reset view ONLY when a DIFFERENT test is selected
      const t = this.test();
      if (t && t.path !== this.lastPath) {
        this.lastPath = t.path;
        this.result.set(null);
        this.logsExpanded.set(false);
      } else if (!t) {
        this.lastPath = '';
      }
    });
  }

  runTest() {
    const t = this.test();
    if (!t) return;
    
    this.isRunning.set(true);
    this.result.set(null);
    
    this.api.runTest(t.path).subscribe({
      next: (res) => {
        this.result.set(res);
        this.lastRunTime.set(new Date());
        this.isRunning.set(false);
        this.logsExpanded.set(!res.passed); // Auto expand logs if failed
      },
      error: (err) => {
        console.error(err);
        this.isRunning.set(false);
      }
    });
  }

  toggleLogs() {
    this.logsExpanded.update(v => !v);
  }
}

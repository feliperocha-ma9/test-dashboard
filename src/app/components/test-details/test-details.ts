import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService, TestNode, RunResult } from '../../services/api';

@Component({
  selector: 'app-test-details',
  imports: [CommonModule, DatePipe],
  templateUrl: './test-details.html',
  styleUrl: './test-details.css'
})
export class TestDetails implements OnChanges {
  @Input() test: TestNode | null = null;
  
  result: RunResult | null = null;
  isRunning = false;
  lastRunTime: Date | null = null;
  logsExpanded = false;

  constructor(private api: ApiService) {}

  ngOnChanges() {
    // Reset view when test changes
    if (this.test) {
      this.result = null; // Clear previous result? Or keep cache if we had store. Keeping simple: clear.
      this.logsExpanded = false;
    }
  }

  runTest() {
    if (!this.test) return;
    
    this.isRunning = true;
    this.result = null;
    
    this.api.runTest(this.test.path).subscribe({
      next: (res) => {
        this.result = res;
        this.lastRunTime = new Date();
        this.isRunning = false;
        this.logsExpanded = !res.passed; // Auto expand logs if failed
      },
      error: (err) => {
        console.error(err);
        this.isRunning = false;
      }
    });
  }

  toggleLogs() {
    this.logsExpanded = !this.logsExpanded;
  }
}

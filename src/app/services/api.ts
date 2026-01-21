import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface TestNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TestNode[];
  status?: 'passed' | 'failed' | 'not-run';
  lastRun?: string | null;
  logs?: string | null;
  isRunning?: boolean;
  isQueued?: boolean;
}

export interface RunResult {
  passed: boolean;
  output: string;
  command: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = 'http://localhost:3001/api';

  constructor(private http: HttpClient) { }

  getTests(): Observable<TestNode[]> {
    return this.http.get<TestNode[]>(`${this.apiUrl}/tests`);
  }

  createTest(name: string, group?: string, record: boolean = false): Observable<any> {
    return this.http.post(`${this.apiUrl}/create`, { name, group, record });
  }

  runTest(testPath: string, headless: boolean = true): Observable<RunResult> {
    return this.http.post<RunResult>(`${this.apiUrl}/run`, { testPath, headless });
  }

  deleteTest(testPath: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/delete`, { body: { testPath } });
  }

  deleteGroup(testPath: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/delete-group`, { body: { testPath } });
  }

  editTest(testPath: string): Observable<{ recordingId: string }> {
    return this.http.post<{ recordingId: string }>(`${this.apiUrl}/edit`, { testPath });
  }

  getRecordStatus(recordingId: string): Observable<{ status: string }> {
    return this.http.get<{ status: string }>(`${this.apiUrl}/record/status/${recordingId}`);
  }

  confirmRecord(recordingId: string, action: 'save' | 'discard'): Observable<any> {
    return this.http.post(`${this.apiUrl}/record/confirm`, { recordingId, action });
  }

  getFileContent(testPath: string): Observable<{ content: string }> {
    return this.http.get<{ content: string }>(`${this.apiUrl}/test/content`, { params: { testPath } });
  }

  saveFileContent(testPath: string, content: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/test/save`, { testPath, content });
  }

  getVariables(): Observable<Record<string, string>> {
    return this.http.get<Record<string, string>>(`${this.apiUrl}/variables`);
  }

  saveVariables(variables: Record<string, string>): Observable<any> {
    return this.http.post(`${this.apiUrl}/variables`, variables);
  }
}

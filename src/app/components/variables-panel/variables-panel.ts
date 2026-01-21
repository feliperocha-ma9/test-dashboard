import { Component, OnInit, signal, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api';

interface VariableRow {
  key: string;
  value: string;
}

@Component({
  selector: 'app-variables-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './variables-panel.html',
  styleUrl: './variables-panel.css'
})
export class VariablesPanel implements OnInit {
  close = output<void>();
  
  rows = signal<VariableRow[]>([]);
  isLoading = signal(true);
  isSaving = signal(false);

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getVariables().subscribe({
      next: (vars) => {
        const rows = Object.entries(vars).map(([key, value]) => ({ key, value }));
        if (rows.length === 0) {
          rows.push({ key: '', value: '' });
        }
        this.rows.set(rows);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load variables:', err);
        this.isLoading.set(false);
      }
    });
  }

  addRow() {
    this.rows.update(current => [...current, { key: '', value: '' }]);
  }

  removeRow(index: number) {
    this.rows.update(current => {
      const updated = [...current];
      updated.splice(index, 1);
      if (updated.length === 0) {
        updated.push({ key: '', value: '' });
      }
      return updated;
    });
  }

  onSave() {
    this.isSaving.set(true);
    const variableMap: Record<string, string> = {};
    
    this.rows().forEach(row => {
      const key = row.key.trim();
      if (key) {
        variableMap[key] = row.value;
      }
    });

    this.api.saveVariables(variableMap).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.close.emit();
      },
      error: (err) => {
        console.error('Failed to save variables:', err);
        this.isSaving.set(false);
        alert('Falha ao salvar variáveis');
      }
    });
  }

  onCancel() {
    this.close.emit();
  }
}

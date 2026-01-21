const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const app = express();
const PORT = 3001;
const TESTS_DIR = path.join(__dirname, '../tests');

app.use(cors());
app.use(bodyParser.json());

// Ensure tests directory exists
if (!fs.existsSync(TESTS_DIR)) {
  fs.mkdirSync(TESTS_DIR, { recursive: true });
}

const HISTORY_FILE = path.join(__dirname, 'run_history.json');

// Helper to load history
function loadHistory() {
    if (!fs.existsSync(HISTORY_FILE)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    } catch (e) {
        console.error('Failed to load history:', e);
        return {};
    }
}

// Helper to save history
function saveHistory(history) {
    try {
        fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
    } catch (e) {
        console.error('Failed to save history:', e);
    }
}

// Helper to list tests recursively
function getTests(dir) {
    const history = loadHistory();
    
    function traverse(currentDir) {
        const items = fs.readdirSync(currentDir, { withFileTypes: true });
        return items.map((item) => {
            const fullPath = path.join(currentDir, item.name);
            const relativePath = path.relative(TESTS_DIR, fullPath);
            
            if (item.isDirectory()) {
                return {
                    name: item.name,
                    path: relativePath,
                    type: 'directory',
                    children: traverse(fullPath)
                };
            } else {
                const runData = history[relativePath] || {};
                return {
                    name: item.name,
                    path: relativePath,
                    type: 'file',
                    status: runData.status || 'not-run',
                    lastRun: runData.lastRun || null,
                    logs: runData.logs || null
                };
            }
        }).filter(node => node.type === 'directory' || node.name.endsWith('.spec.ts'));
    }
    
    return traverse(dir);
}

// GET /api/tests
app.get('/api/tests', (req, res) => {
    try {
        const tests = getTests(TESTS_DIR);
        res.json(tests);
    } catch (err) {
        console.error('List tests error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/create
app.post('/api/create', (req, res) => {
    try {
        const { name, group, record } = req.body;
        
        let targetDir = TESTS_DIR;
        if (group) {
            targetDir = path.join(TESTS_DIR, group);
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }
        }
        
        // Convert to snake_case (robust version)
        const snakeName = name.trim().toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
        const fileName = `${snakeName}.spec.ts`;
        const filePath = path.join(targetDir, fileName);
        
        if (fs.existsSync(filePath)) {
            return res.status(409).json({ error: 'Test already exists' });
        }
        
        const content = `import { test, expect } from '@playwright/test';

test('${name}', async ({ page }) => {
  // Recorded test for ${name}
});`;

        fs.writeFileSync(filePath, content);

        if (record) {
            console.log('Starting codegen for:', filePath);
            const { spawn } = require('child_process');
            const codegen = spawn('npx', ['playwright', 'codegen', '--target=playwright-test', '-o', filePath], {
                cwd: path.join(__dirname, '..'),
                detached: true,
                stdio: 'ignore'
            });
            codegen.unref();
        }

        res.json({ message: 'Created', path: path.relative(TESTS_DIR, filePath), recording: record });
    } catch (err) {
        console.error('Create test error:', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/run
app.post('/api/run', (req, res) => {
    const { testPath, headless = true } = req.body; // relative path inside tests/
    
    if (!testPath) {
        return res.status(400).json({ error: 'No test path provided' });
    }
    
    // Security check: prevent directory traversal
    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join('tests', safePath);
    
    const cmd = `npx playwright test "${fullPath}" --reporter=line ${headless ? '' : '--headed'}`;
    console.log('Running:', cmd);

    exec(cmd, { cwd: path.join(__dirname, '..') }, (error, stdout, stderr) => {
        let output = stdout + '\n' + stderr;
        
        // Strip ANSI escape codes
        output = output.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
        
        const passed = !error;
        
        // Update history
        const history = loadHistory();
        history[testPath] = {
            status: passed ? 'passed' : 'failed',
            lastRun: new Date().toISOString(),
            logs: output
        };
        saveHistory(history);

        res.json({
            passed,
            output,
            command: cmd
        });
    });
});

// DELETE /api/delete
app.delete('/api/delete', (req, res) => {
    const { testPath } = req.body;
    
    if (!testPath) {
        return res.status(400).json({ error: 'No test path provided' });
    }
    
    // Security check: prevent directory traversal
    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join('tests', safePath);
    
    if (!fs.existsSync(fullPath)) {
        return res.status(404).json({ error: 'Test file not found' });
    }
    
    try {
        // Delete the file
        fs.unlinkSync(fullPath);
        
        // Remove from history
        const history = loadHistory();
        if (history[testPath]) {
            delete history[testPath];
            saveHistory(history);
        }
        
        res.json({ message: 'Deleted', path: testPath });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ error: 'Failed to delete file' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

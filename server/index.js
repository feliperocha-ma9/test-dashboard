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
const VARIABLES_FILE = path.join(__dirname, 'variables.json');

// Helper to load variables
function loadVariables() {
    if (!fs.existsSync(VARIABLES_FILE)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(VARIABLES_FILE, 'utf8'));
    } catch (e) {
        console.error('Failed to load variables:', e);
        return {};
    }
}

// Helper to save variables
function saveVariables(vars) {
    try {
        fs.writeFileSync(VARIABLES_FILE, JSON.stringify(vars, null, 2));
    } catch (e) {
        console.error('Failed to save variables:', e);
    }
}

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
                let displayName = item.name;
                
                try {
                    const content = fs.readFileSync(fullPath, 'utf8');
                    const match = content.match(/test\(['"](.*?)['"]/);
                    if (match && match[1]) {
                        displayName = match[1];
                    }
                } catch (e) {
                    console.error(`Failed to read test name from ${fullPath}:`, e);
                }

                return {
                    name: displayName,
                    fileName: item.name,
                    path: relativePath,
                    type: 'file',
                    status: runData.status || 'not-run',
                    lastRun: runData.lastRun || null,
                    logs: runData.logs || null
                };
            }
        }).filter(node => node.type === 'directory' || (node.fileName && node.fileName.endsWith('.spec.ts')));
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

            codegen.on('exit', () => {
                try {
                    if (fs.existsSync(filePath)) {
                        let content = fs.readFileSync(filePath, 'utf8');
                        // Replace the generic 'test' name from codegen with the actual name
                        content = content.replace(/test\('test',/g, `test('${name}',`);
                        fs.writeFileSync(filePath, content);
                        console.log(`Fixed test name in ${filePath}`);
                    }
                } catch (e) {
                    console.error('Failed to fix test name after initial record:', e);
                }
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
    
    const cmd = `npx playwright test "${fullPath}" --reporter=line ${headless ? '' : '--headed --workers=1'}`;
    console.log('Running:', cmd);

    const variables = loadVariables();
    const envVars = { ...process.env, ...variables };

    exec(cmd, { cwd: path.join(__dirname, '..'), env: envVars }, (error, stdout, stderr) => {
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

// DELETE /api/delete-group
app.delete('/api/delete-group', (req, res) => {
    const { testPath } = req.body;
    if (!testPath) return res.status(400).json({ error: 'No test path provided' });

    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join('tests', safePath);

    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isDirectory()) {
        return res.status(404).json({ error: 'Group directory not found' });
    }

    try {
        // Recursive deletion
        fs.rmSync(fullPath, { recursive: true, force: true });
        
        // Remove all children from history
        const history = loadHistory();
        Object.keys(history).forEach(key => {
            if (key.startsWith(testPath)) {
                delete history[key];
            }
        });
        saveHistory(history);

        res.json({ message: 'Group deleted', path: testPath });
    } catch (err) {
        console.error('Delete group error:', err);
        res.status(500).json({ error: 'Failed to delete group' });
    }
});

// --- Recording Flow with Confirmation ---
const activeRecordings = new Map();

// POST /api/edit (Renamed to Record Start)
app.post('/api/edit', (req, res) => {
    const { testPath } = req.body;
    if (!testPath) return res.status(400).json({ error: 'No test path provided' });

    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const originalPath = path.join('tests', safePath);

    if (!fs.existsSync(originalPath)) {
        return res.status(404).json({ error: 'Test file not found' });
    }

    try {
        const recordingId = Date.now().toString();
        const tempPath = path.join('tests', `.temp_${recordingId}_${path.basename(originalPath)}`);

        // Copy original content to temp so user can edit existing test steps
        fs.copyFileSync(originalPath, tempPath);

        console.log(`Starting recording ${recordingId} on temp file: ${tempPath}`);
        
        const { spawn } = require('child_process');
        const codegen = spawn('npx', ['playwright', 'codegen', '--target=playwright-test', '-o', tempPath], {
            cwd: path.join(__dirname, '..'),
            detached: true,
            stdio: 'ignore'
        });

        activeRecordings.set(recordingId, {
            originalPath,
            tempPath,
            testPath,
            status: 'recording',
            process: codegen
        });

        codegen.on('exit', () => {
            console.log(`Recording process ${recordingId} exited.`);
            const rec = activeRecordings.get(recordingId);
            if (rec) {
                rec.status = 'finished';
                try {
                    if (fs.existsSync(rec.tempPath)) {
                        let content = fs.readFileSync(rec.tempPath, 'utf8');
                        // The test path usually has the name as the base filename
                        const actualName = path.basename(rec.testPath, '.spec.ts').replace(/_/g, ' ');
                        content = content.replace(/test\('test',/g, `test('${actualName}',`);
                        fs.writeFileSync(rec.tempPath, content);
                    }
                } catch (e) {
                    console.error('Failed to fix test name in temp file:', e);
                }
            }
        });

        codegen.unref();
        res.json({ recordingId, message: 'Recording started' });
    } catch (err) {
        console.error('Record start error:', err);
        res.status(500).json({ error: 'Failed to start recording' });
    }
});

// GET /api/record/status/:id
app.get('/api/record/status/:id', (req, res) => {
    const { id } = req.params;
    const rec = activeRecordings.get(id);
    if (!rec) return res.status(404).json({ error: 'Recording session not found' });

    res.json({ status: rec.status });
});

// POST /api/record/confirm
app.post('/api/record/confirm', (req, res) => {
    const { recordingId, action } = req.body; // action: 'save' | 'discard'
    const rec = activeRecordings.get(recordingId);
    
    if (!rec) return res.status(404).json({ error: 'Recording session not found' });

    try {
        if (action === 'save') {
            fs.copyFileSync(rec.tempPath, rec.originalPath);
            console.log(`Confirmed: Saved recording ${recordingId} to ${rec.originalPath}`);
        } else {
            console.log(`Discarded recording ${recordingId}`);
        }

        // Cleanup
        if (fs.existsSync(rec.tempPath)) {
            fs.unlinkSync(rec.tempPath);
        }
        activeRecordings.delete(recordingId);

        res.json({ message: action === 'save' ? 'Changes saved' : 'Changes discarded' });
    } catch (err) {
        console.error('Confirm error:', err);
        res.status(500).json({ error: 'Failed to finalize recording' });
    }
});

// GET /api/test/content
app.get('/api/test/content', (req, res) => {
    const { testPath } = req.query;
    if (!testPath) return res.status(400).json({ error: 'No test path provided' });

    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.join('tests', safePath);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Test file not found' });
    }

    try {
        const content = fs.readFileSync(filePath, 'utf8');
        res.json({ content });
    } catch (err) {
        console.error('Read error:', err);
        res.status(500).json({ error: 'Failed to read file' });
    }
});

// POST /api/test/save
app.post('/api/test/save', (req, res) => {
    const { testPath, content } = req.body;
    if (!testPath) return res.status(400).json({ error: 'No test path provided' });
    if (content === undefined) return res.status(400).json({ error: 'No content provided' });

    const safePath = path.normalize(testPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.join('tests', safePath);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Test file not found' });
    }

    try {
        fs.writeFileSync(filePath, content, 'utf8');
        res.json({ message: 'Saved', path: testPath });
    } catch (err) {
        console.error('Save error:', err);
        res.status(500).json({ error: 'Failed to save file' });
    }
});

// GET /api/variables
app.get('/api/variables', (req, res) => {
    res.json(loadVariables());
});

// POST /api/variables
app.post('/api/variables', (req, res) => {
    saveVariables(req.body);
    res.json({ message: 'Variables saved' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

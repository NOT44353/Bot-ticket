import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import path from 'path';
import fs from 'fs';
import { spawn, ChildProcess } from 'child_process';
import { loadConfig, AllTicketConfig } from './config';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());
app.use(express.static('public'));

let botProcess: ChildProcess | null = null;
let isRunning = false;

// Broadcast message to all connected clients
function broadcast(message: string, type: string = 'info') {
    wss.clients.forEach(client => {
        if (client.readyState === 1) { // WebSocket.OPEN
            client.send(JSON.stringify({ message, type }));
        }
    });
}

// Load config from .env file
function loadConfigFromFile(): AllTicketConfig {
    try {
        return loadConfig();
    } catch (error) {
        return {
            email: '',
            password: '',
            eventUrl: '',
        };
    }
}

// Save config to .env file
function saveConfigToFile(config: Partial<AllTicketConfig>) {
    const envPath = '.env';
    let envContent = '';
    
    // Read existing .env file
    if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf8');
    }
    
    // Update or add config values
    const envVars = {
        ALLTICKET_EMAIL: config.email || '',
        ALLTICKET_PASSWORD: config.password || '',
        ALLTICKET_EVENT_URL: config.eventUrl || '',
        ALLTICKET_CARD_LAST4: config.cardLast4 || '',
        ALLTICKET_HOLDER_NAME: config.cardHolderName || '',
        ALLTICKET_CVV: config.cvv || '',
        ALLTICKET_EXPMONTH: config.expMonth || '',
        ALLTICKET_EXPYEAR: config.expYear || '',
        ALLTICKET_AUTO_POLL_MS: config.autoPollBuyMs?.toString() || '',
        ALLTICKET_AUTO_MAX_WAIT_MS: config.autoBuyMaxWaitMs?.toString() || '',
        ALLTICKET_AUTO_ADVANCE: config.autoAdvance?.toString() || '',
        ALLTICKET_SEAT_KEYWORDS: config.seatKeywords?.join(',') || '',
        ALLTICKET_SEAT_MAX_PRICE: config.seatMaxPrice?.toString() || '',
        ALLTICKET_BLOCK_HEAVY: (config as any).blockHeavy?.toString() || '',
    };
    
    // Update existing lines or add new ones
    Object.entries(envVars).forEach(([key, value]) => {
        const regex = new RegExp(`^${key}=.*$`, 'm');
        const newLine = `${key}=${value}`;
        
        if (regex.test(envContent)) {
            envContent = envContent.replace(regex, newLine);
        } else {
            envContent += `\n${newLine}`;
        }
    });
    
    // Clean up extra newlines
    envContent = envContent.replace(/\n{3,}/g, '\n\n').trim() + '\n';
    
    fs.writeFileSync(envPath, envContent);
}

// API Routes
app.get('/api/config', (req, res) => {
    try {
        const config = loadConfigFromFile();
        res.json(config);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load config' });
    }
});

app.post('/api/start', async (req, res) => {
    if (isRunning) {
        return res.status(400).json({ error: 'Bot is already running' });
    }
    
    try {
        const config = req.body;
        
        // Validate required fields
        if (!config.email || !config.password || !config.eventUrl) {
            return res.status(400).json({ error: 'Missing required fields: email, password, eventUrl' });
        }
        
        // Save config to .env file
        saveConfigToFile(config);
        
        // Convert config to environment variables
        const env = {
            ...process.env,
            ALLTICKET_EMAIL: config.email,
            ALLTICKET_PASSWORD: config.password,
            ALLTICKET_EVENT_URL: config.eventUrl,
            ALLTICKET_CARD_LAST4: config.cardLast4 || '',
            ALLTICKET_HOLDER_NAME: config.cardHolderName || '',
            ALLTICKET_CVV: config.cvv || '',
            ALLTICKET_EXPMONTH: config.expMonth || '',
            ALLTICKET_EXPYEAR: config.expYear || '',
            ALLTICKET_AUTO_POLL_MS: config.pollInterval?.toString() || '500',
            ALLTICKET_AUTO_MAX_WAIT_MS: config.maxWait?.toString() || '600000',
            ALLTICKET_AUTO_ADVANCE: config.autoAdvance?.toString() || 'false',
            ALLTICKET_SEAT_KEYWORDS: config.seatKeywords?.join(',') || '',
            ALLTICKET_SEAT_MAX_PRICE: config.maxPrice?.toString() || '',
            ALLTICKET_BLOCK_HEAVY: (config as any).blockHeavy?.toString() || 'false',
        };
        
        // Start bot process
        const isBuilt = fs.existsSync('dist/allticket.js');
        const command = isBuilt ? 'node' : 'npx';
        const args = isBuilt ? ['dist/allticket.js'] : ['ts-node', 'src/allticket.ts'];
        
        botProcess = spawn(command, args, {
            env,
            stdio: ['pipe', 'pipe', 'pipe'],
            shell: true
        });
        
        isRunning = true;
        
        // Handle bot output
        botProcess.stdout?.on('data', (data) => {
            const message = data.toString().trim();
            if (message) {
                broadcast(message, 'info');
            }
        });
        
        botProcess.stderr?.on('data', (data) => {
            const message = data.toString().trim();
            if (message) {
                broadcast(message, 'error');
            }
        });
        
        botProcess.on('close', (code) => {
            isRunning = false;
            botProcess = null;
            if (code === 0) {
                broadcast('บอททำงานเสร็จสิ้น', 'success');
            } else {
                broadcast(`บอทหยุดทำงาน (exit code: ${code})`, 'error');
            }
        });
        
        botProcess.on('error', (error) => {
            isRunning = false;
            botProcess = null;
            broadcast(`เกิดข้อผิดพลาด: ${error.message}`, 'error');
        });
        
        res.json({ success: true, message: 'Bot started successfully' });
        
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

app.post('/api/stop', (req, res) => {
    if (!isRunning || !botProcess) {
        return res.status(400).json({ error: 'Bot is not running' });
    }
    
    try {
        botProcess.kill('SIGTERM');
        isRunning = false;
        botProcess = null;
        broadcast('บอทถูกหยุดโดยผู้ใช้', 'info');
        res.json({ success: true, message: 'Bot stopped successfully' });
    } catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
});

app.get('/api/status', (req, res) => {
    res.json({ 
        isRunning, 
        status: isRunning ? 'running' : 'idle' 
    });
});

// WebSocket connection handler
wss.on('connection', (ws) => {
    console.log('WebSocket client connected');
    
    ws.on('close', () => {
        console.log('WebSocket client disconnected');
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📱 Open your browser and go to http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    if (botProcess) {
        botProcess.kill('SIGTERM');
    }
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});

const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');

const app = express();
const port = 8092;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let extensionClient = null;
const pendingRequests = new Map();

wss.on('connection', (ws) => {
  console.log('Extension connected');
  extensionClient = ws;

  ws.on('message', (message) => {
    let data;
    try {
      data = JSON.parse(message);
    } catch (e) {
      console.error('Failed to parse message from extension:', message);
      return;
    }
    console.log('Received from extension:', data.type, data.requestId);

    if (data.type === 'response' && data.requestId) {
      const pending = pendingRequests.get(data.requestId);
      if (pending) {
        pending.res.json({
          id: `msg_${uuidv4()}`,
          type: 'message',
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: data.text
            }
          ],
          model: data.model || 'gemini-2.0-flash-exp',
          stop_reason: 'end_turn',
          stop_sequence: null,
          usage: {
            input_tokens: 0,
            output_tokens: 0
          }
        });
        pendingRequests.delete(data.requestId);
      }
    }
  });

  ws.on('close', () => {
    console.log('Extension disconnected');
    if (extensionClient === ws) {
      extensionClient = null;
    }
  });
});

app.post('/v1/messages', (req, res) => {
  console.log('Received request from Claude Code');
  if (!extensionClient) {
    return res.status(503).json({ error: 'Extension not connected' });
  }

  const requestId = uuidv4();
  const { messages, system, model } = req.body;

  pendingRequests.set(requestId, { res, reqBody: req.body });

  extensionClient.send(JSON.stringify({
    type: 'request',
    requestId,
    messages,
    system,
    model
  }));

  // Timeout after 5 minutes
  setTimeout(() => {
    if (pendingRequests.has(requestId)) {
      pendingRequests.get(requestId).res.status(504).json({ error: 'Request timed out' });
      pendingRequests.delete(requestId);
    }
  }, 300000);
});

// Anthropic base URL usually ends with /v1, so we also support /anthropic/v1/messages
app.post('/anthropic/v1/messages', (req, res) => {
  // Forward to the same handler
  app.handle(req, res);
});

server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

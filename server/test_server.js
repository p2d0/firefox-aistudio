const http = require('http');

async function testServer() {
  const data = JSON.stringify({
    messages: [{ role: 'user', content: [{ type: 'text', text: 'Hello' }] }],
    model: 'claude-3-5-sonnet-20241022'
  });

  const options = {
    hostname: 'localhost',
    port: 8092,
    path: '/v1/messages',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': data.length
    }
  };

  console.log('Sending test request to server...');
  const req = http.request(options, (res) => {
    console.log(`Status Code: ${res.statusCode}`);
    res.on('data', (d) => {
      process.stdout.write(d);
    });
  });

  req.on('error', (error) => {
    console.error('Test failed (expected if extension is not connected):', error.message);
  });

  req.write(data);
  req.end();
}

testServer();

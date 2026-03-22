let socket = null;
let reconnectInterval = 5000;

function connect() {
  socket = new WebSocket('ws://localhost:8092');

  socket.onopen = () => {
    console.log('Connected to local server');
  };

  socket.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log('Received message from server:', data);

    if (data.type === 'request') {
      chrome.tabs.query({ url: 'https://aistudio.google.com/prompts/new_chat*' }, (tabs) => {
        if (tabs.length > 0) {
          const tabId = tabs[0].id;
          chrome.tabs.sendMessage(tabId, data, (response) => {
            if (response && response.type === 'response') {
              socket.send(JSON.stringify(response));
            }
          });
        } else {
          console.error('AI Studio tab not found');
        }
      });
    }
  };

  socket.onclose = () => {
    console.log('Disconnected from local server, reconnecting...');
    setTimeout(connect, reconnectInterval);
  };

  socket.onerror = (error) => {
    console.error('WebSocket error:', error);
    socket.close();
  };
}

connect();

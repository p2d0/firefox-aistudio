console.log('Claude Code Adapter content script loaded');

const SELECTORS = {
    systemInstructionsButton: '/html/body/app-root/ms-app/div/div/div[3]/div/span/ms-prompt-renderer/ms-chunk-editor/ms-right-side-panel/div/ms-run-settings/div[2]/div/ms-prompt-run-settings-switcher/ms-prompt-run-settings/div[1]/ms-system-instructions-panel',
    systemInstructionsTextarea: '/html/body/div[1]/div/div[2]/mat-dialog-container/div/div/mat-dialog-content/div/ms-system-instructions/textarea',
    promptTextarea: '.cdk-textarea-autosize',
    runButton: '/html/body/app-root/ms-app/div/div/div[3]/div/span/ms-prompt-renderer/ms-chunk-editor/section/footer/ms-prompt-box/div[2]/div[2]/div[2]/ms-run-button/button',
    newChatButton: 'button.mat-mdc-tooltip-trigger:nth-child(4)',
    responses: 'ms-message-content',
    stopButton: 'ms-run-button button:has(mat-icon[fonticon="stop"])'
};

function getElementByXPath(xpath) {
    return document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
}

function getElement(selector) {
    if (selector.startsWith('/') || selector.startsWith('(')) {
        return getElementByXPath(selector);
    }
    return document.querySelector(selector);
}

async function setSystemInstructions(instructions) {
    const btn = getElement(SELECTORS.systemInstructionsButton);
    if (btn) {
        btn.click();
        await new Promise(r => setTimeout(r, 1000));
        const textarea = getElement(SELECTORS.systemInstructionsTextarea);
        if (textarea) {
            textarea.value = instructions;
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise(r => setTimeout(r, 500));
            // Close dialog
            const closeBtn = document.querySelector('mat-dialog-container button[mat-dialog-close], mat-dialog-container button.close-button');
            if (closeBtn) {
                closeBtn.click();
            } else {
                // Press Escape
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            }
            await new Promise(r => setTimeout(r, 500));
        }
    }
}

async function handleRequest(request) {
    console.log('Handling request:', request);
    const { messages, system, requestId } = request;

    // Optional: New Chat
    // const newChatBtn = getElement(SELECTORS.newChatButton);
    // if (newChatBtn) newChatBtn.click();
    // await new Promise(r => setTimeout(r, 1000));

    if (system) {
        await setSystemInstructions(system);
    }

    const lastMessage = messages[messages.length - 1];
    const promptText = lastMessage.content[0].text;

    const textarea = getElement(SELECTORS.promptTextarea);
    if (textarea) {
        textarea.value = promptText;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(r => setTimeout(r, 500));

        const runBtn = getElement(SELECTORS.runButton);
        if (runBtn) {
            runBtn.click();
            const responseText = await waitForResponse();
            return {
                type: 'response',
                requestId,
                text: responseText
            };
        }
    }
    return { type: 'response', requestId, text: 'Error: Could not find prompt elements' };
}

async function waitForResponse() {
    return new Promise((resolve) => {
        let lastText = '';
        let stableCount = 0;
        const checkInterval = setInterval(() => {
            const responses = document.querySelectorAll(SELECTORS.responses);
            const lastResponse = responses[responses.length - 1];

            if (lastResponse) {
                const currentText = lastResponse.innerText;
                if (currentText === lastText && currentText.length > 0) {
                    stableCount++;
                } else {
                    stableCount = 0;
                    lastText = currentText;
                }

                // Check if run button is back to "Run" state
                const runBtn = getElement(SELECTORS.runButton);
                const isRunning = runBtn && (runBtn.disabled || runBtn.querySelector('mat-icon[fonticon="stop"]'));

                if (stableCount > 5 && !isRunning) {
                    clearInterval(checkInterval);
                    resolve(currentText);
                }
            }
        }, 1000);

        // Max wait 2 minutes
        setTimeout(() => {
            clearInterval(checkInterval);
            const responses = document.querySelectorAll(SELECTORS.responses);
            const lastResponse = responses[responses.length - 1];
            resolve(lastResponse ? lastResponse.innerText : 'Error: Timeout waiting for response');
        }, 120000);
    });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'request') {
        handleRequest(request).then(sendResponse);
        return true;
    }
});

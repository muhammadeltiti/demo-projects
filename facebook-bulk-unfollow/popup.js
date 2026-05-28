const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const delayInput = document.getElementById('delayInput');
const limitInput = document.getElementById('limitInput');
const countUnfollowed = document.getElementById('countUnfollowed');
const countErrors = document.getElementById('countErrors');
const progressFill = document.getElementById('progressFill');
const statusMsg = document.getElementById('statusMsg');
const goFollowingLink = document.getElementById('goFollowingLink');

let pollingInterval = null;

function setRunning(running) {
  startBtn.style.display = running ? 'none' : 'block';
  stopBtn.style.display = running ? 'block' : 'none';
  delayInput.disabled = running;
  limitInput.disabled = running;
}

function updateUI(state) {
  if (!state) return;
  countUnfollowed.textContent = state.unfollowed ?? 0;
  countErrors.textContent = state.errors ?? 0;
  statusMsg.textContent = state.message ?? '';

  const limit = state.limit || 0;
  const done = state.unfollowed || 0;
  if (limit > 0) {
    progressFill.style.width = Math.min(100, Math.round((done / limit) * 100)) + '%';
  } else {
    progressFill.style.width = done > 0 ? '100%' : '0%';
  }

  setRunning(state.running ?? false);
}

function pollState() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) return;
    chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_STATE' }, (resp) => {
      if (chrome.runtime.lastError) return;
      updateUI(resp);
    });
  });
}

function startPolling() {
  if (pollingInterval) clearInterval(pollingInterval);
  pollingInterval = setInterval(pollState, 800);
}

function stopPolling() {
  if (pollingInterval) clearInterval(pollingInterval);
  pollingInterval = null;
}

// Build the following page URL from the active tab's profile
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0] && tabs[0].url && tabs[0].url.includes('facebook.com')) {
    const url = new URL(tabs[0].url);
    goFollowingLink.href = 'https://www.facebook.com' + url.pathname.split('/').slice(0, 2).join('/') + '/following';
  } else {
    goFollowingLink.href = 'https://www.facebook.com/following';
  }
});

startBtn.addEventListener('click', () => {
  const delay = parseInt(delayInput.value, 10) || 1500;
  const limit = parseInt(limitInput.value, 10) || 0;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) {
      statusMsg.textContent = 'No active tab found.';
      return;
    }

    const url = tabs[0].url || '';
    if (!url.includes('facebook.com')) {
      statusMsg.textContent = 'Please navigate to facebook.com first.';
      return;
    }

    chrome.tabs.sendMessage(
      tabs[0].id,
      { type: 'START_UNFOLLOW', delay, limit },
      (resp) => {
        if (chrome.runtime.lastError) {
          statusMsg.textContent = 'Could not connect to page. Please reload the Facebook tab.';
          return;
        }
        updateUI(resp);
        startPolling();
      }
    );
  });
});

stopBtn.addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) return;
    chrome.tabs.sendMessage(tabs[0].id, { type: 'STOP_UNFOLLOW' }, (resp) => {
      if (chrome.runtime.lastError) return;
      updateUI(resp);
      stopPolling();
    });
  });
});

// On open, sync state from content script
pollState();
startPolling();

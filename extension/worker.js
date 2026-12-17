// Pages already open when the extension is installed have missed declarative injection.
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({url: ['http://*/*', 'https://*/*']});
  await Promise.allSettled(tabs.filter(tab => !tab.discarded).map(tab =>
    chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['demo.js', 'banner.js']})
  ));
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type !== 'feed') return;
  const path = msg.id === 'live' ? 'live' : String(msg.id);
  if (!/^(today|live|[0-9a-fA-F-]{36}|\d+)$/.test(path)) { reply({error: 'Invalid match'}); return; }
  fetch('http://127.0.0.1:4381/matches/' + path, {signal: AbortSignal.timeout(12000)})
    .then(async response => {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Feed unavailable');
      reply({data});
    }).catch(error => reply({error: error instanceof TypeError
      ? 'Cannot reach the local feed server. Run node --env-file=.env server/start.mjs from the project folder.'
      : error.message}));
  return true;
});

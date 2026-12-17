async function show(id) {
  try {
    await chrome.storage.local.set({selection: {id, selectedAt: Date.now()}});
    window.close();
  } catch {
    document.querySelector('#notice').textContent = 'Could not save the selected match. Please try again.';
  }
}
document.querySelector('#demo').onclick = () => show('demo');
(async () => {
  const section = document.querySelector('#matches');
  document.querySelector('#day').textContent = new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  try {
    const {data,error} = await chrome.runtime.sendMessage({type:'feed',id:'today'});
    if (error) throw Error(error);
    if (!data.length) {
      section.textContent = 'No matches listed for today.';
      return;
    }
    const time = new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
    data.sort((a,b) => Number(b.phase==='Live') - Number(a.phase==='Live') || Date.parse(a.startsAt)-Date.parse(b.startsAt));
    section.replaceChildren(...data.map(match => {
      const button = document.createElement('button');
      const name = document.createElement('strong');
      const details = document.createElement('small');
      name.textContent = match.title;
      const start = Date.parse(match.startsAt);
      details.textContent = [match.phase || match.status, match.format?.toUpperCase(), Number.isFinite(start) && time.format(start)].filter(Boolean).join(' · ');
      button.append(name,details);
      button.onclick = () => show(match.id);
      return button;
    }));
  } catch (error) {
    section.textContent = error.message || 'Could not load today’s matches.';
  }
})();

(() => {
  if (globalThis.boundaryInstalled) return;
  globalThis.boundaryInstalled = true;
  let close = () => {};
  function showSelection(selection) {
    close();
    if (selection) mount(selection);
  }

  let selectionChanged = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.selection) return;
    selectionChanged = true;
    showSelection(changes.selection.newValue);
  });
  chrome.storage.local.get('selection').then(({selection}) => {
    if (!selectionChanged) showSelection(selection);
  });

  if (location.href.split('?')[0] === chrome.runtime.getURL('match.html')) {
    const id = new URLSearchParams(location.search).get('id') || 'demo';
    document.querySelector('#open').onclick = () => chrome.storage.local.set({selection: {id, selectedAt: Date.now()}});
  }

  function mount({id, selectedAt}) {
    const demo = id === 'demo';
    const host = document.createElement('div');
    host.style.cssText = 'all:initial!important;position:fixed!important;z-index:2147483647!important;display:block!important';
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML = `<style>
    [hidden]{display:none!important}
    *{box-sizing:border-box}
    article{
      display:flex;align-items:center;flex-wrap:wrap;gap:3px 16px;
      padding:4px 10px;background:#102720;color:#f1f6ec;color-scheme:dark;
      font:13px/1.2 system-ui,sans-serif;overflow-wrap:anywhere;
      box-shadow:0 0 0 1px #496653,0 2px 8px #07150f40;max-height:100dvh;overflow:auto
    }
    header,.scoreline,.players,.bowling,footer,.tools{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;min-width:0}
    header{align-items:center}.brand{font-weight:750;letter-spacing:-.04em}
    .badge{color:#d1ed95;font:650 10px system-ui;letter-spacing:.06em}
    #score{font-size:20px;font-weight:750;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
    small,#innings,#time{font-size:11px;color:#b4c7bc}
    footer{font-size:12px;color:#c7d9ca}#event,.ball{color:#d5f598;font-weight:700}
    .ball{display:inline-block}footer:has(#event:empty) .ball{display:none}
    .tools{align-items:center;margin-inline-start:auto;flex-wrap:nowrap;gap:4px}
    select,button{font:inherit;color:inherit;background:#203b30;border:1px solid #47604f;border-radius:4px;padding:2px 6px;cursor:pointer}
    #drag{cursor:grab;touch-action:none}
    @media(max-width:600px){article{gap:3px 10px;padding:3px 6px}#score{font-size:17px}}
    </style><article aria-label="Cricket score banner">
      <header><span class="brand">Boundary</span><span class="badge"></span></header>
      <div class="scoreline"><small id="title"></small><strong id="score">Loading…</strong><span id="innings"></span></div>
      <div class="players" hidden><small>Batting · * on strike</small><strong id="first"></strong><strong id="second"></strong></div>
      <div class="bowling" hidden><small>Bowling · wickets/runs</small><strong id="bowler"></strong></div>
      <small id="status"></small>
      <footer><span class="ball" aria-hidden="true">●</span><span id="event" aria-live="polite"></span><span id="recent"></span><span id="time"></span></footer>
      <div class="tools"><button id="drag" title="Drag to the top or bottom" aria-label="Move banner">⠿</button><select aria-label="Banner position"><option>Top</option><option>Bottom</option></select><button id="hide" aria-label="Hide banner">×</button></div>
    </article>`;
    const $ = selector => root.querySelector(selector);
    document.documentElement.append(host);
    $('.badge').textContent = demo ? 'REPLAY' : 'MATCH';
    let active = true, timer, animationTimer, last, failures = 0, seen, pending = [], busy = false;
    function dock(edge, persist=false) {
      $('select').value = edge;
      host.style.setProperty('left','0','important');
      host.style.setProperty('right','0','important');
      host.style.setProperty('top',edge === 'Top' ? '0' : 'auto','important');
      host.style.setProperty('bottom',edge === 'Bottom' ? '0' : 'auto','important');
      if (persist) chrome.storage.local.set({edge});
    }
    dock('Top');
    let moved = false;
    chrome.storage.local.get('edge').then(({edge}) => {if (!moved && ['Top','Bottom'].includes(edge)) dock(edge);});
    $('select').onchange = e => {moved=true; dock(e.target.value,true);};
    const drag = $('#drag');
    drag.onclick = e => {if(e.detail===0) $('select').focus();};
    drag.onpointerdown = e => {drag.setPointerCapture(e.pointerId);};
    drag.onpointermove = e => {
      if (!drag.hasPointerCapture(e.pointerId)) return;
      moved=true;
      dock(e.clientY < innerHeight / 2 ? 'Top' : 'Bottom');
    };
    drag.onpointerup = () => dock($('select').value,true);
    function animate() {
      clearTimeout(animationTimer);
      if (!pending.length) return;
      const label = pending.shift().label;
      $('#event').textContent = label;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const arc = /six|6 runs/i.test(label);
        const travel = arc || /four|boundary/i.test(label);
        const frames = travel ? [{transform:'translateX(0)'},{transform:arc?'translate(14px,-12px)':'translateX(14px)'},{transform:'translateX(28px)',opacity:0}] : [{opacity:.25},{opacity:1}];
        $('.ball').animate(frames,{duration:800});
        $('#event').animate([{opacity:.3},{opacity:1}],{duration:480});
      }
      animationTimer = setTimeout(animate,1100);
    }
    function render(s) {
      $('.badge').textContent = demo ? 'REPLAY' : s.summaryOnly ? 'DELAYED · CRICAPI' : 'MATCH';
      $('.players').hidden = Boolean(s.summaryOnly);
      $('#bowler').parentElement.hidden = Boolean(s.summaryOnly);
      $('#title').textContent = s.title;
      $('#score').textContent = s.team+' '+(s.runs??'—')+'/'+(s.wickets??'—');
      const [whole,part='0'] = String(s.overs).split('.');
      const balls = Number(whole)*6+Number(part);
      $('#innings').textContent = [['Awaiting innings','1st innings','2nd innings','3rd innings','4th innings'][s.innings] || 'Awaiting innings',(s.overs??'—')+' overs',balls>0?'CRR '+(6*s.runs/balls).toFixed(1):''].filter(Boolean).join(' · ');
      [$('#first'),$('#second')].forEach((el,i)=>{
        const b = s.batters[i];
        el.textContent = b ? b.name+(b.strike?' *':'')+'  '+b.runs+' ('+b.balls+')':'—';
      });
      $('#bowler').textContent = s.bowler ? s.bowler.name+'  '+s.bowler.wickets+'/'+s.bowler.runs : '—';
      const start = Date.parse(s.startsAt);
      if (s.runs == null && s.summaryOnly) {
        $('#score').textContent = s.done ? 'Match ended' : s.started ? 'Awaiting score' : 'Scheduled';
        $('#innings').textContent = Number.isFinite(start) ? new Date(start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}) : '';
      }
      $('#status').textContent = [s.status,s.venue,s.feedNotice].filter(Boolean).join(' · ');
      if (s.summaryOnly) {
        const changed = last && ['runs','wickets','innings','overs'].some(key => last[key] !== s[key]);
        $('#event').textContent = changed ? 'Score updated' : 'Score summary';
        if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          $('#score').animate([{color:'#d5f598',opacity:.5},{color:'inherit',opacity:1}],{duration:800});
        }
        last = s;
        return;
      }
      const events = s.events;
      const continuous = seen && !failures && last?.innings===s.innings;
      if (continuous) pending.push(...events.filter(e=>!seen.has(e.id)));
      seen = new Set(events.map(e=>e.id));
      if (pending.length) animate();
      else $('#event').textContent = events.at(-1)?.label || '';
      $('#recent').textContent = events.slice(-6,-1).map(e=>e.label).join(' · ');
      last = s;
    }
    function age() {
      $('#time').textContent = failures ? 'Feed interrupted'+(last?' · '+Math.max(0,Math.floor((Date.now()-last.updated)/1000))+'s since update':'') : last ? (demo && last.done?'Replay complete':'Checked '+new Date(last.updated).toLocaleTimeString()) : '';
    }
    async function tick() {
      clearTimeout(timer);
      if (!active || busy || document.hidden || last?.done) return;
      busy=true;
      try {
        let snapshot;
        if (demo) snapshot = globalThis.boundaryDemo(Math.max(0, Math.floor((Date.now() - selectedAt) / 2800)));
        else {
          const result = await chrome.runtime.sendMessage({type:'feed',id});
          if (result.error) throw Error(result.error);
          snapshot=result.data;
        }
        if(!active) return;
        render(snapshot);
        failures=0;
      } catch { failures++; seen=null; }
      finally {busy=false;}
      age();
      if(active && !last?.done) timer=setTimeout(tick,demo?2800:String(id).includes('-') ? (failures ? 300000 : last?.refreshAfterMs ?? 300000) : Math.min(120000,15000*2**failures));
    }
    function visibility() { clearTimeout(timer); seen=null; pending=[]; if(!document.hidden) tick(); }
    const clock=setInterval(age,5000);
    close = () => {active=false;clearTimeout(timer);clearTimeout(animationTimer);clearInterval(clock);document.removeEventListener('visibilitychange',visibility);host.remove();};
    $('#hide').title = 'Hide banner in all tabs';
    $('#hide').onclick = () => chrome.storage.local.remove('selection');
    document.addEventListener('visibilitychange',visibility);
    tick();
  }
})();

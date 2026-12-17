import {createBudget} from './cricapi-budget.mjs';

const minute = 60000;
function interval(match, pages) {
  if (!match?.started || match.done) return 15 * minute * pages;
  const minutes = /^t20i?$/i.test(match.format) ? 5 : /^odi$/i.test(match.format) ? 10 : 15;
  return minutes * minute * pages;
}

export function createFreeFeed(token, request = fetch, now = Date.now, reserve = createBudget(null, now)) {
  let matches = [];
  let pending;
  let loadedAt = -Infinity;
  let pages = 1;
  let retryAt = 0;
  let failure;

  async function page(offset) {
    const url = new URL('https://api.cricapi.com/v1/currentMatches');
    url.searchParams.set('apikey', token);
    url.searchParams.set('offset', String(offset));
    reserve(offset === 0 ? pages : 1);
    const response = await request(url, {signal: AbortSignal.timeout(9000)});
    if (!response.ok) throw Error('CricAPI unavailable');
    const body = await response.json();
    if (body.status !== 'success' || !Array.isArray(body.data)) throw Error('CricAPI rejected the request');
    return body;
  }

  async function load() {
    const rows = [];
    let body, pageCount = 0;
    do {
      body = await page(rows.length);
      pageCount++;
      rows.push(...body.data);
    } while (body.data.length && rows.length < Number(body.info?.totalRows));
    const next = rows.map(match => {
      const scores = match.score || [];
      const current = scores.at(-1);
      const team = current?.inning?.replace(/\s+innings?\s+\d+$/i, '');
      const done = Boolean(match.matchEnded || match.matchWinner || /\b(won by|abandoned|no result|match tied)\b/i.test(match.status));
      return {
        startsAt: match.dateTimeGMT?.replace(/(?:Z|[+]00:00)?$/i, 'Z'), date: match.date,
        venue: match.venue, format: match.matchType,
        id: match.id, title: match.name, team: team || '—', innings: scores.length,
        runs: current?.r, wickets: current?.w, overs: current?.o, status: match.status,
        started: match.matchStarted ?? Boolean(scores.length || match.tossWinner),
        done, summaryOnly: true, batters: [], bowler: null, events: [], updated: now()
      };
    });
    matches = next;
    pages = pageCount;
    loadedAt = now();
    failure = undefined;
    retryAt = 0;
  }

  return async key => {
    const selected = matches.find(m => m.id === key);
    if (!pending && now() >= retryAt && now() >= loadedAt + interval(selected, pages)) {
      pending = load().catch(error => {
        failure = error;
        retryAt = error.retryAt ?? now() + 5 * minute;
      }).finally(() => { pending = undefined; });
    }
    await pending;
    if (failure && !selected) throw failure;
    if (key === 'today') {
      const today = new Date(now());
      const localDay = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
      return matches.filter(m => (m.startsAt ? new Date(m.startsAt).toDateString() === today.toDateString() : m.date === localDay) || (m.started && !m.done))
        .map(({id,title,startsAt,format,started,done,status}) => ({id,title,startsAt,format,status,
          phase: done ? 'Finished' : started ? 'Live' : 'Scheduled'}));
    }
    if (key === 'live') return matches.filter(m => m.started && !m.done && /^(odi|t20i?)$/i.test(m.format)).map(({id,title}) => ({id,title}));
    const match = matches.find(m => m.id === key);
    if (!match) throw Error('Match is no longer in the current feed');
    return {...match, refreshAfterMs: Math.max(1000, Math.max(retryAt, loadedAt + interval(match, pages)) - now()),
      feedNotice: failure ? (failure.retryAt ? 'Daily CricAPI budget reached' : 'Feed interrupted') : ''};
  };
}

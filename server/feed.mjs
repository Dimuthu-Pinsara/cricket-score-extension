const inning = row => Number(String(row?.inning ?? row?.scoreboard ?? '').replace(/^S/i,''));
const playerName = player => player?.fullname || player?.name || [player?.firstname,player?.lastname].filter(Boolean).join(' ') || 'Awaiting player';
export const title = f => [f.localteam?.name || 'Home', f.visitorteam?.name || 'Away'].join(' vs ');
export const supported = f => /^(ODI|T20I?|Twenty20|One Day International)$/i.test(f.type || '');

function outcome(ball, players) {
  const s = ball.score || {};
  const extras = s.name || '';
  let label = s.six ? 'SIX' : s.four ? 'FOUR' : extras || (s.runs == null ? 'Delivery' : s.runs+' runs');
  if ((s.four || s.six) && (s.noball || s.noball_runs)) label += ' + no-ball';
  if (s.is_wicket) {
    const name = players.get(ball.batsmanout_id);
    label = ['Wicket', name, extras && !/^(out|wicket)$/i.test(extras) ? extras : ''].filter(Boolean).join(' · ');
  }
  return {id:String(ball.id),label};
}

export function snapshot(f) {
  const r = [...(f.runs || [])].sort((a,b)=>inning(a)-inning(b)).at(-1);
  const n = inning(r);
  const teams = [f.localteam,f.visitorteam].filter(Boolean);
  const team = teams.find(t=>t.id===r?.team_id);
  const batting = (f.batting || []).filter(b=>inning(b)===n);
  const players = new Map(batting.map(b=>[b.player_id, playerName(b.batsman)]));
  const deliveries = (f.balls || []).filter(b=>b.team_id===r?.team_id && b.id!=null).sort((a,b)=>a.id-b.id);
  const last = deliveries.at(-1);
  const dismissed = new Set(deliveries.filter(b=>b.score?.is_wicket && b.batsmanout_id).map(b=>b.batsmanout_id));
  const active = batting.filter(b=>!dismissed.has(b.player_id) && !b.catch_stump_player_id && !b.runout_by_id && !b.bowling_player_id);
  const current = active.slice(-2);
  const bowler = (f.bowling || []).find(b=>inning(b)===n && b.player_id===last?.bowler_id);
  const toss = teams.find(t=>t.id===f.toss_won_team_id);
  const status = [f.status,f.note,toss && f.elected ? toss.code+' chose to '+f.elected : ''].filter(Boolean).join(' · ');
  return {title:title(f),team:team?.code || team?.name || '—', innings:n,runs:r?.score,wickets:r?.wickets,overs:r?.overs,
    status,batters:current.map(b=>({name:playerName(b.batsman),runs:b.score,balls:b.ball,strike:b.active===true})),
    bowler:bowler ? {name:playerName(bowler.bowler || last?.bowler),wickets:bowler.wickets,runs:bowler.runs} : null,
    events:deliveries.map(b=>outcome(b,players)),done:/finished|abandon|cancel|no result|^drawn$/i.test(f.status),updated:Date.now()};
}

export function cached(load, ttl=15000) {
  const entries = new Map();
  return async key => {
    const now = Date.now();
    for(const [id,item] of entries) if(item.until<=now) entries.delete(id);
    if(entries.has(key)) return entries.get(key).promise;
    const item = {until:Infinity};
    item.promise = Promise.resolve().then(()=>load(key)).then(value=>{
      item.until=Date.now()+ttl;
      return value;
    }, err=>{entries.delete(key);throw err;});
    entries.set(key,item);
    return item.promise;
  };
}

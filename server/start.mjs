import {fileURLToPath} from 'node:url';
import {createBudget} from './cricapi-budget.mjs';
import http from 'node:http';
import {cached,snapshot,supported,title} from './feed.mjs';
import {createFreeFeed} from './cricapi.mjs';
const freeKey = process.env.CRICAPI_KEY;
const token = process.env.SPORTMONKS_API_TOKEN;
const sportmonks = cached(async key=>{
  const schedule = key.startsWith('today/');
  const list = schedule || key==='live';
  const url=new URL('https://cricket.sportmonks.com/api/v2.0/'+(schedule?'fixtures':list?'livescores':'fixtures/'+key));
  url.searchParams.set('api_token',token);
  url.searchParams.set('include', list?'localteam,visitorteam':'localteam,visitorteam,runs,batting.batsman,bowling.bowler,balls.score');
  if (schedule) {
    const start = new Date(key.slice(6));
    const end = new Date(start);
    end.setDate(end.getDate()+1);
    url.searchParams.set('filter[starts_between]', [start,end].map(d=>d.toISOString().slice(0,10)).join(','));
    const fixtures = [];
    for (let page=1;;page++) {
      url.searchParams.set('page',String(page));
      const response = await fetch(url,{signal:AbortSignal.timeout(9000)});
      if (!response.ok) throw Error('Fixture lookup failed');
      const body = await response.json();
      fixtures.push(...body.data.filter(f=>new Date(f.starting_at)>=start && new Date(f.starting_at)<end));
      if (!(page < body.meta?.pagination?.total_pages)) break;
    }
    return fixtures.map(f=>({id:f.id,title:title(f),startsAt:f.starting_at,format:f.type,status:f.status}));
  }
  const resp=await fetch(url,{signal:AbortSignal.timeout(9000)});
  if (!resp.ok) throw Error('Feed returned HTTP '+resp.status);
  const {data}=await resp.json();
  return list ? data.filter(supported).map(f=>({id:f.id,title:title(f)})) : snapshot(data);
});
const ledger = fileURLToPath(new URL('../.cricapi-usage.json', import.meta.url));
const get = freeKey ? createFreeFeed(freeKey, fetch, Date.now, createBudget(ledger)) : key => {
  if (key !== 'today') return sportmonks(key);
  const midnight = new Date();
  midnight.setHours(0,0,0,0);
  return sportmonks('today/'+midnight.toISOString());
};
http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  res.setHeader('Cache-Control','no-store');
  const match=/^\/matches\/(today|live|[0-9a-fA-F-]{36}|\d{1,12})$/.exec(req.url);
  let body;
  if(req.method!=='GET' || !match){res.statusCode=404;body={error:'Unknown endpoint'};}
  else if(!freeKey && !token){res.statusCode=503;body={error:'Set CRICAPI_KEY on the server to connect the free feed.'};}
  else try {body=await get(match[1]);} catch (error) {res.statusCode=error.retryAt ? 429 : 502;body={error:error.retryAt ? error.message : 'Cricket feed unavailable'};}
  res.end(JSON.stringify(body));
}).listen(4381,'127.0.0.1',()=>console.log('Boundary feed listening at http://127.0.0.1:4381'));

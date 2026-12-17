import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreeFeed} from './cricapi.mjs';

test('list and multiple viewers share one batch and follow the selected ODI cadence', async () => {
  let now = 0, calls = 0;
  const match = {id:'a',name:'IND vs SL',matchType:'odi',matchStarted:true,
    score:[{inning:'India Inning 1',r:300,w:6,o:50},{inning:'Sri Lanka Inning 1',r:0,w:0,o:0}]};
  const get = createFreeFeed('test',async () => {
    calls++;
    return Response.json({status:'success',data:[match,{...match,id:'b',matchEnded:true}]});
  },()=>now);
  const [list,s] = await Promise.all([get('live'),get('a')]);
  assert.deepEqual(list,[{id:'a',title:'IND vs SL'}]);
  assert.equal(s.team,'Sri Lanka');
  assert.equal(s.innings,2);
  assert.equal(s.wickets,0);
  assert.deepEqual(s.events,[]);
  now=599999;
  assert.equal((await get('b')).done,true);
  assert.equal(calls,1);
  now++;
  await get('a');
  assert.equal(calls,2);
});

test('quota error does not trigger a new upstream call per viewer', async () => {
  let calls=0;
  const get=createFreeFeed('test',async()=>{calls++;return Response.json({status:'failure'});});
  await assert.rejects(get('live'));
  await assert.rejects(get('live'));
  assert.equal(calls,1);
});

test('today includes later pages, scheduled and finished games, and ongoing Tests', async () => {
  const now = new Date(2026,11,17,12).valueOf();
  const timestamp = days => new Date(2026,11,17+days,12).toISOString().slice(0,-1);
  const rows = [
    {id:'old',dateTimeGMT:timestamp(-1),matchEnded:true},
    {id:'test',dateTimeGMT:timestamp(-1),matchStarted:true},
    {id:'fixture',dateTimeGMT:timestamp(0)},
    {id:'result',dateTimeGMT:timestamp(0),matchEnded:true},
    {id:'tomorrow',dateTimeGMT:timestamp(1)}
  ].map(m=>({...m,name:m.id,matchType:'test',venue:'Galle'}));
  const offsets = [];
  const get = createFreeFeed('test',async url=>{
    const offset = Number(url.searchParams.get('offset'));
    offsets.push(offset);
    return Response.json({status:'success',data:rows.slice(offset,offset+2),info:{totalRows:rows.length}});
  },()=>now);
  assert.deepEqual((await get('today')).map(m=>[m.id,m.phase]),[
    ['test','Live'],['fixture','Scheduled'],['result','Finished']
  ]);
  assert.equal((await get('fixture')).venue,'Galle');
  assert.deepEqual(offsets,[0,2,4]);
});

test('a two-page T20 refresh waits ten minutes, even across concurrent tabs', async () => {
  let time = 0, calls = 0;
  const get = createFreeFeed('test', async url => {
    calls++;
    const id = url.searchParams.get('offset');
    return Response.json({status:'success',info:{totalRows:2},data:[{id,matchType:'t20',matchStarted:true}]});
  }, () => time);
  assert.equal((await get('0')).refreshAfterMs,600000);
  time = 599999;
  assert.equal((await get('0')).refreshAfterMs,1_000);
  assert.equal(calls,2);
  time++;
  await Promise.all([get('0'),get('1')]);
  assert.equal(calls,4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {cached,snapshot} from './feed.mjs';
import '../extension/demo.js';

test('replay covers six legal deliveries, one wide, strike changes and wicket',()=>{
  const frames=Array.from({length:8},(_,i)=>globalThis.boundaryDemo(i));
  assert.equal(frames[1].overs,frames[2].overs);
  assert.equal(frames[3].batters[1].strike,true);
  assert.equal(frames[5].wickets,5);
  assert.equal(frames.at(-1).events.length,7);
  assert.equal(frames.at(-1).done,true);
});

test('second innings filters deliveries and keeps bowler wicket credit independent',()=>{
  const value=snapshot({status:'Finished',localteam:{id:1,name:'India'},visitorteam:{id:2,code:'SL'},runs:[
    {inning:2,team_id:2,score:25,wickets:1,overs:3.2},{inning:1,team_id:1,score:24}],
    balls:[{team_id:1,id:1},{team_id:2,id:3,bowler_id:7,score:{is_wicket:true,name:'Run Out'}},{team_id:2,id:2,score:{name:'Wide'}}],
    bowling:[{scoreboard:'S2',player_id:7,wickets:0,runs:9,bowler:{fullname:'A Bowler'}}]});
  assert.deepEqual(value.events.map(e=>e.id),['2','3']);
  assert.equal(value.bowler.wickets,0);
  assert.equal(value.innings,2);
  assert.equal(value.done,true);
});

test('concurrent viewers share refresh and a failed refresh can retry',async()=>{
  let calls=0;
  const get=cached(async()=>{if(++calls===1)throw Error('unavailable');return calls;});
  await assert.rejects(get('match'));
  assert.deepEqual(await Promise.all([get('match'),get('match')]),[2,2]);
});

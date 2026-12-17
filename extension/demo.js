// Illustrative six legal deliveries plus a wide, beginning midway through an over.
globalThis.boundaryDemo = index => {
  const rows = [
    ['39.3',320,4,82,64,31,27,0,'',48],
    ['39.4',324,4,86,65,31,27,0,'FOUR',52],
    ['39.4',325,4,86,65,31,27,0,'Wide',53],
    ['39.5',326,4,87,66,31,27,1,'1 run',54],
    ['40',332,4,87,66,37,28,0,'SIX',60],
    ['40.1',332,5,0,0,37,28,0,'Wicket · Kohli',42],
    ['40.2',332,5,0,1,37,28,0,'Dot',42],
    ['40.3',334,5,2,2,37,28,0,'2 runs',44]
  ];
  index = Math.min(index, rows.length - 1);
  const [overs,runs,wickets,a,ab,b,bb,striker,,conceded] = rows[index];
  return {title:'India vs Sri Lanka',team:'IND',innings:1,runs,wickets,overs,
    status:'ODI 2 of 3 · SL chose to bowl · SL leads 1–0',
    batters:[[index >= 5 ? 'H. Pandya' : 'V. Kohli',a,ab],['K. Rahul',b,bb]].map(([name,runs,balls],i)=>({name,runs,balls,strike:i===striker})),
    bowler:{name:index>=5?'M. Theekshana':'W. Hasaranga', wickets:index>=5?1:2,runs:conceded},
    events:rows.slice(1,index+1).map((row,i)=>({id:String(i+1),label:row[7]})),
    done:index===rows.length-1,updated:Date.now()};
};

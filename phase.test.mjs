import {test} from 'node:test';
import assert from 'node:assert/strict';
import {schedule,owner,audit,fixture} from './phase.mjs';

test('equal total, different owner: play a synthetic stereo impulse through both splits',()=>{
  const good=schedule(fixture).cuts;
  const bad=schedule({...fixture,start:0}).cuts;
  assert.deepEqual(good,[0,1601,3203,4804,6406,8008]);
  assert.equal(good.at(-1),bad.at(-1));
  assert.deepEqual(audit(fixture,bad),{ok:false,edge:1,pulse:1601,expected:1,observed:0});
  const pcm=new Int16Array(2*8008);
  pcm[2*1601+1]=12345;
  const split=cuts=>cuts.slice(1).map((end,i)=>pcm.slice(2*cuts[i],2*end).includes(12345));
  assert.deepEqual(split(good),[false,true,false,false,false]);
  assert.deepEqual(split(bad),[true,false,false,false,false]);
  assert.deepEqual(audit(fixture,good),{ok:true});
});

test('verify the rounding interval and splice invariance for 6400 clips',()=>{
  for (const [numerator,denominator] of [[30000,1001],[60000,1001],[24000,1001],[24,1],[25,1]])
    for (const hz of [44100,48000,96000,32000]) {
      const spec={...fixture,numerator,denominator,hz};
      const all=schedule({...spec,start:0,count:52}).cuts;
      for (let start=0;start<32;start++) for(let count=1;count<=19;count+=2) {
        const {sourceOffset,cuts}=schedule({...spec,start,count});
        assert.equal(Number(sourceOffset),all[start]);
        assert.deepEqual(cuts,all.slice(start,start+count+1).map(x=>x-all[start]));
        for(let i=0;i<=count;i++){
          // Independent inequality: -1/2 < rounded minus ideal <= 1/2.
          const twice=2*((Number(sourceOffset)+cuts[i])*numerator-(start+i)*hz*denominator);
          assert.ok(-numerator<twice && twice<=numerator);
          assert.equal(owner(cuts,cuts[i]),i===count?null:i);
          assert.equal(owner(cuts,cuts[i]-1),i===0?null:i-1);
        }
      }
    }
});

test('exact ties, large source index and early/late trim',()=>{
  const spec={...fixture,numerator:2,denominator:1,hz:3,start:Number.MAX_SAFE_INTEGER,count:2};
  assert.deepEqual(schedule(spec),{sourceOffset:'13510798882111487',cuts:[0,1,3]});
  assert.equal(audit(spec,[0,1,2]).observed,null);
  assert.equal(audit(spec,[0,1,4]).expected,null);
});

test('fail closed on ambiguous clocks, invalid metadata or bad proposals',()=>{
  for (const edit of [{mode:'vfr'},{epoch:null},{numerator:29.97},{start:undefined},
    {count:0},{hz:1},{denominator:0},{start:-1},{count:100001},{hz:Infinity},
    {hz:Number.MAX_SAFE_INTEGER,denominator:90000}])
    assert.throws(()=>schedule({...fixture,...edit}));
  for(const cuts of [[1,2],[0,1,2,2,3,4],[0,1,2,,4,5],[0,1,2,3,4,4.1]])
    assert.throws(()=>audit(fixture,cuts));
});

test('the offline viewer uses this exact arithmetic module',async()=>{
  const {readFileSync}=await import('node:fs');
  const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  assert.equal(read('index.html').split('// BEGIN shared module\n')[1].split('// END shared module')[0],read('phase.mjs'));
});

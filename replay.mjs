import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {audit,fixture,owner,schedule} from './phase.mjs';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const mode=process.argv[2];
assert.ok(['verify','replay','record'].includes(mode));
const tasks={
  preflight:'reject ambiguous timeline metadata',
  phase:'preserve source phase',
  ownership:'locate transient splice boundary'
};
const temp=mkdtempSync(join(tmpdir(),'cutphase-'));
const data=mode==='record'?resolve('evidence'):temp;
const cli=resolve('node_modules/@knolo/cli/bin/knolo.mjs');
const box=resolve('node_modules/@knolo/box/bin/knolo-box.mjs');
const mcp=resolve('node_modules/@knolo/mcp/bin/knolo-mcp.mjs');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const put=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const run=(bin,...args)=>execFileSync(process.execPath,[bin,...args],{
  encoding:'utf8',env:{...process.env,HOME:temp,USERPROFILE:temp,GROK_HOME:join(temp,'.grok')},
  stdio:['ignore','pipe','pipe'],timeout:30000
});
const receipt=(...args)=>JSON.parse(run(cli,'receipt',...args));

function inspect(bundle,pack,pin) {
  const verify=receipt('verify',bundle,'--pack',pack);
  assert.deepEqual([verify.ok,verify.decision,verify.integrity,verify.redactedCaller],
    [true,'allow','record-and-replay',true]);
  assert.equal(verify.stateRoot,pin.stateRoot);
  assert.equal(verify.byteSha256,pin.sha256);
  const cite=receipt('cite',bundle,'--pack',pack);
  assert.deepEqual(cite,{version:'knolo-verified-answer-v1',bundleSha256:'sha256-'+sha(bundle),
    pack:{byteSha256:pin.sha256,stateRoot:pin.stateRoot}});
  return {verify,cite};
}

function bind(bundle,key,pin) {
  const {receipt:r}=read(bundle);
  assert.deepEqual(read(bundle).policy,read(join(dirname(bundle),'policy.json')));
  assert.equal(r.query,tasks[key],'wrong question');
  assert.equal(r.match,'all');
  assert.equal(r.hitCount,1);
  assert.equal(r.queryResult.hits[0].objectId,pin.objects[key],'wrong rule');
}

function check(directory) {
  const pack=join(directory,'cutphase.v5');
  const report=read(join(directory,'results.json'));
  const pin=report.pin;
  assert.equal(sha(pack),pin.sha256);
  run(cli,'verify',pack);
  for(const key of Object.keys(tasks)) {
    const path=join(directory,key+'.json');
    assert.deepEqual(inspect(path,pack,pin),report.results[key]);
    bind(path,key,pin);
    console.log('verified and bound:',key,report.results[key].cite.bundleSha256);
  }
  const phase=join(directory,'phase.json');
  // A valid receipt for another question survives native verification.
  assert.throws(()=>bind(phase,'ownership',pin),/wrong question/);
  const damaged=read(phase);
  damaged.receipt.queryResult.hits[0].objectId=pin.objects.ownership;
  const swapped=join(temp,'edited-'+mode+'.json');
  put(swapped,damaged);
  for (const action of ['verify','cite']) {
    assert.throws(()=>receipt(action,swapped,'--pack',pack),
      e=>Number.isInteger(e.status) && e.status!==0 && (action!=='cite'||!e.stdout.trim()));
  }
  // A correct citation can also accompany a wrong answer.
  assert.throws(()=>schedule({...fixture,mode:'vfr'}),/constant/);
  const correct=schedule(fixture).cuts;
  const reset=schedule({...fixture,start:0}).cuts;
  assert.equal(correct.at(-1),reset.at(-1));
  const failure=audit(fixture,reset);
  assert.deepEqual(failure,{ok:false,edge:1,pulse:1601,expected:1,observed:0});
  assert.equal(owner(correct,1601),1);
  console.log('rejected edited hit, swapped citation and reset schedule:',failure);
}

async function build() {
  const managed=join(temp,'managed');
  mkdirSync(managed);
  const config=join(temp,'box.json');
  run(box,'init','--config',config,'--skills',resolve('rules'),'--managed-skills',managed,'--agent','cutphase');
  const settings=read(config);
  for(const scope of ['memory','transcripts','files']) assert.deepEqual(settings.scopes[scope].roots,[]);
  assert.deepEqual(settings.scopes.skills.roots,[resolve('rules'),managed]);
  run(box,'build','--config',config);
  const root=join(temp,'.knolo','box');
  const {sha256,stateRoot}=read(join(root,'pins.json')).scopes.skills;
  const image=join(data,'cutphase.v5');
  writeFileSync(image,readFileSync(join(root,'skills.v5')),{flag:'wx'});
  const policy=join(data,'policy.json');
  put(policy,read(join(root,'policy.json')));
  const mcpConfig=join(temp,'server.json');
  put(mcpConfig,{agentId:'cutphase',auditDir:join(temp,'audit'),mounts:[{
    id:'skills',path:image,sha256,stateRoot,policyPath:policy,agents:['cutphase'],principal:'box:reader'
  }]});
  const client=new Client({name:'cutphase',version:'1.0.0'});
  const pin={sha256,stateRoot,objects:{}};
  const results={};
  try {
    await client.connect(new StdioClientTransport({command:process.execPath,args:[mcp,'--config',mcpConfig]}));
    for (const [key,query] of Object.entries(tasks)) {
      const response=await client.callTool({name:'knolo_search',arguments:{query}});
      assert.ok(!response.isError);
      const {hits}=JSON.parse(response.content[0].text);
      assert.equal(hits.length,1);
      const [hit]=hits;
      assert.equal(hit.match,'all');
      assert.equal(hit.stateRoot,stateRoot);
      const path='rules/'+key+'/SKILL.md';
      assert.ok(hit.excerpt.startsWith('source: '+path+'\n'));
      assert.ok(hit.excerpt.endsWith(readFileSync(path,'utf8').trimEnd()));
      pin.objects[key]=hit.objectId;
      const bundle=join(data,key+'.json');
      receipt('export',hit.receiptId,'--config',mcpConfig,'--redact','--out',bundle);
      results[key]=inspect(bundle,image,pin);
    }
  } finally {await client.close()}
  put(join(data,'results.json'),{pin,results});
  if (mode==='replay') {
    assert.deepEqual(pin,read('evidence/results.json').pin);
    assert.deepEqual(read(policy),read('evidence/policy.json'));
  }
}

try {
  if (mode==='record') {
    assert.ok(!existsSync(data),'Refusing to overwrite frozen evidence');
    mkdirSync(data);
  }
  if (mode!=='verify') await build();
  check(mode==='verify'?'evidence':data);
} finally {rmSync(temp,{recursive:true,force:true})}

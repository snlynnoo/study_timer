import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {openDatabase} from '../server/database.ts';
import {createApi} from '../server/api.ts';
import {RELEASES,LATEST_RELEASE} from '../server/releaseHistory.ts';
import {APP_VERSION} from '../src/lib/appInfo.ts';

test('release history has stable increasing IDs, unique versions, and consistent package metadata',()=>{
  assert.ok(RELEASES.length>0);
  assert.equal(new Set(RELEASES.map(item=>item.version)).size,RELEASES.length);
  for(const [index,release] of RELEASES.entries()){
    assert.ok(Number.isSafeInteger(release.id)&&release.id>0);
    if(index)assert.ok(release.id>RELEASES[index-1].id);
    assert.match(release.version,/^\d+\.\d+\.\d+$/);
    assert.ok(release.title.trim());assert.ok(release.changes.length>0&&release.changes.every(item=>item.trim()));
    if(release.date)assert.equal(new Date(release.date).toISOString().slice(0,10),release.date);
  }
  assert.equal(LATEST_RELEASE.version,APP_VERSION);
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url),'utf8'));
  assert.equal(pkg.version,APP_VERSION);assert.equal(lock.version,APP_VERSION);assert.equal(lock.packages[''].version,APP_VERSION);
});

test('updates are readable by all accounts; read markers persist independently and cannot skip unseen releases',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'updates-')),filename=path.join(dir,'test.sqlite');
  const db=openDatabase(filename);
  for(const [id,role] of [['admin','admin'],['member','user']]){
    db.prepare('INSERT INTO users (id,email,name,role,password_hash,created_at) VALUES (?,?,?,?,?,?)').run(id,`${id}@example.test`,id,role,'initialized',new Date().toISOString());
    db.prepare('INSERT INTO auth_sessions VALUES (?,?,?)').run(createHash('sha256').update(id).digest('hex'),id,Date.now()+3600_000);
  }
  const app=express();app.use(express.json());app.use('/api',createApi(db,path.join(dir,'setup.txt')));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${(server.address() as any).port}/api`;
  const call=async(url:string,owner?:string,body?:unknown,origin?:string)=>{
    const response=await fetch(base+url,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(owner?{cookie:`study_session=${owner}`}:{ }),...(origin?{origin}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
  };
  try {
    for(const url of ['/updates','/updates/unread-count'])assert.equal((await call(url)).status,401);
    assert.equal((await call('/updates/seen',undefined,{through_id:1})).status,401);
    for(const owner of ['admin','member']){
      const history=await call('/updates',owner);assert.equal(history.status,200);
      assert.deepEqual(history.data.items,[...RELEASES].reverse());assert.equal(history.data.through_id,LATEST_RELEASE.id);
      assert.equal(history.data.seen_through_id,0);
      assert.equal((await call('/updates/unread-count',owner)).data.count,RELEASES.length);
    }
    const first=RELEASES[0].id;
    await call('/updates/seen','member',{through_id:first,user_id:'admin'});
    assert.equal((await call('/updates/unread-count','member')).data.count,RELEASES.length-1);
    assert.equal((await call('/updates/unread-count','admin')).data.count,RELEASES.length);
    for(const marker of [-1,0.5,LATEST_RELEASE.id+1,'1',null])assert.equal((await call('/updates/seen','member',{through_id:marker})).status,400);
    assert.equal((await call('/updates/seen','member',{through_id:LATEST_RELEASE.id},'https://evil.example')).status,403);
    assert.equal((await call('/updates/unread-count','member')).data.count,RELEASES.length-1);
    const ack=await call('/updates/seen','member',{through_id:LATEST_RELEASE.id});assert.equal(ack.data.count,0);
    await call('/updates/seen','member',{through_id:first});await call('/updates/seen','member',{through_id:0});
    assert.equal((await call('/updates','member')).data.seen_through_id,LATEST_RELEASE.id);
    assert.equal((await call('/updates/unread-count','admin')).data.count,RELEASES.length);
    const reopened=openDatabase(filename);
    try{assert.equal(reopened.prepare('SELECT through_id FROM release_seen WHERE user_id=?').get('member')!.through_id,LATEST_RELEASE.id);}
    finally{reopened.close();}
    db.prepare("UPDATE users SET is_active=0 WHERE id='member'").run();
    assert.equal((await call('/updates','member')).status,401);
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));db.close();rmSync(dir,{recursive:true,force:true});}
});

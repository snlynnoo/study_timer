import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {openDatabase} from '../server/database.ts';
import {createApi} from '../server/api.ts';

test('events persist separately, enforce ownership and validation, and convert atomically',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'events-')),filename=path.join(dir,'test.sqlite'),setup=path.join(dir,'setup.txt');
  const db=openDatabase(filename);
  db.prepare('INSERT INTO users (id,email,name,role,created_at) VALUES (?,?,?,?,?)').run('owner','owner@example.test','Owner','admin',new Date().toISOString());
  const app=express();app.use(express.json());app.use('/api',createApi(db,setup));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${(server.address() as any).port}/api`;
  const call=async(url:string,method='GET',body?:unknown,cookie?:string)=>{
    const response=await fetch(base+url,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  try {
    const cookie=(await call('/auth/setup','POST',{code:readFileSync(setup,'utf8').trim(),password:'OwnerPassword123'})).cookie!;
    await call('/users','POST',{name:'Member',email:'member@example.test',password:'MemberPassword123'},cookie);
    const member=(await call('/auth/login','POST',{email:'member@example.test',password:'MemberPassword123'})).cookie!;
    const draft={title:'Exam registration opens',date:'2026-12-06',notes:'Remember to register'};
    assert.equal((await call('/events?from=2026-12-01&to=2026-12-31')).status,401);
    for(const body of [{...draft,title:' '},{...draft,date:'2026-02-30'},{...draft,notes:'x'.repeat(4001)}])assert.equal((await call('/events','POST',body,cookie)).status,400);
    const created=await call('/events','POST',draft,cookie);assert.equal(created.status,201);const id=created.data.id;
    assert.equal(created.data.completed,undefined);
    assert.deepEqual((await call('/todos?from=2026-12-01&to=2026-12-31','GET',undefined,cookie)).data,[]);
    assert.deepEqual((await call('/events?from=2026-12-01&to=2026-12-31','GET',undefined,member)).data,[]);
    for(const [method,url,body] of [['PATCH',`/events/${id}`,draft],['DELETE',`/events/${id}`,{}],['POST',`/events/${id}/convert`,draft]] as const)assert.equal((await call(url,method,body,member)).status,404);
    assert.equal((await call(`/events/${id}`,'PATCH',{date:'2026-12-07',notes:'Updated'},cookie)).data.date,'2026-12-07');
    const task=await call(`/events/${id}/convert`,'POST',draft,cookie);assert.equal(task.status,200);assert.equal(task.data.completed,false);
    assert.equal(db.prepare('SELECT count(*) AS count FROM calendar_events').get()!.count,0);
    assert.equal((await call(`/todos/${id}/convert`,'POST',{...draft,title:''},cookie)).status,400);
    assert.equal(db.prepare('SELECT count(*) AS count FROM todos').get()!.count,1);
    assert.equal((await call(`/todos/${id}/convert`,'POST',draft,cookie)).status,200);
    assert.equal(db.prepare('SELECT count(*) AS count FROM todos').get()!.count,0);
    const reopened=openDatabase(filename);assert.equal(reopened.prepare('SELECT title FROM calendar_events WHERE id=?').get(id)!.title,draft.title);reopened.close();
    assert.equal((await call(`/events/${id}`,'DELETE',{},cookie)).status,200);
    assert.deepEqual((await call('/events?from=2026-12-01&to=2026-12-31','GET',undefined,cookie)).data,[]);
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));db.close();rmSync(dir,{recursive:true,force:true});}
});

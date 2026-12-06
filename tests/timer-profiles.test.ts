import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {normalizeTimerSettings,selectTimerProfile,updateTimerProfile,addTimerProfile,validTimerProfiles} from '../src/lib/timerProfiles.ts';
import {initialTimer,timerStep} from '../src/lib/timerMachine.ts';
import {openDatabase} from '../server/database.ts';
import {createApi} from '../server/api.ts';
const legacy={work:35,shortBreak:7,longBreak:20,darkModeWhenRunning:true};
const deep={id:'deep',name:'Deep work',work:50,shortBreak:10,longBreak:30};

test('legacy timer durations become Pomado; selecting and editing profiles stay consistent',()=>{
  const initial=normalizeTimerSettings(legacy);
  assert.equal(initial.activeProfileId,'pomado');assert.deepEqual(initial.profiles,[{id:'pomado',name:'Pomado',work:35,shortBreak:7,longBreak:20}]);
  const added=addTimerProfile(initial,deep);assert.equal(added.work,35);assert.equal(added.profiles.length,2);
  const edited=updateTimerProfile(added,'deep',{work:55});assert.equal(edited.work,35);
  const selected=selectTimerProfile(edited,'deep');assert.equal(selected.work,55);assert.equal(selected.shortBreak,10);assert.equal(selected.darkModeWhenRunning,true);assert.ok(validTimerProfiles(selected));
  assert.equal(updateTimerProfile(selected,'deep',{work:60}).work,60);
  assert.equal(selectTimerProfile(selected,'pomado').work,35);
  assert.throws(()=>addTimerProfile(added,{...deep,id:'other',name:' deep WORK '}));
  assert.throws(()=>addTimerProfile(added,{...deep,id:'other',name:'Bad',work:0}));
  assert.ok(validTimerProfiles(legacy));
  assert.equal(validTimerProfiles({...selected,work:99}),false);
  assert.equal(validTimerProfiles({...selected,activeProfileId:'missing'}),false);
});

test('profile changes update idle timers without overwriting a running or paused session',()=>{
  const settings=normalizeTimerSettings({work:25,shortBreak:5,longBreak:15,darkModeWhenRunning:false});
  const chosen=selectTimerProfile(addTimerProfile(settings,deep),'deep');
  assert.equal(timerStep(initialTimer(settings),{type:'settings',now:0},chosen).state.remainingMs,50*60000);
  const started=timerStep(initialTimer(settings),{type:'start',id:'focus',now:1000},settings,{mainTask:'Read',topic:''}).state;
  const running=timerStep(started,{type:'settings',now:11000},chosen).state;
  assert.equal(running.durationMs,25*60000);assert.equal(running.remainingMs,25*60000-10000);
  const paused=timerStep(running,{type:'pause',now:12000},chosen).state;
  assert.equal(timerStep(paused,{type:'settings',now:20000},chosen).state.remainingMs,paused.remainingMs);
  const resumed=timerStep(paused,{type:'start',id:'ignored',now:30000},chosen).state;
  const completed=timerStep(resumed,{type:'tick',now:30000+resumed.remainingMs},chosen);
  assert.equal(completed.events[0].type,'focus');assert.equal((completed.events[0] as any).duration,25);
  assert.equal(completed.state.mode,'shortBreak');assert.equal(completed.state.remainingMs,10*60000);
  assert.equal(timerStep(paused,{type:'reset',now:20000},chosen).state.remainingMs,50*60000);
});

test('timer profiles round-trip per account and reject malformed or inconsistent settings',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'timer-profiles-')),file=path.join(dir,'db.sqlite');
  let db=openDatabase(file);
  for(const id of ['owner','other']){
    db.prepare('INSERT INTO users (id,email,name,role,password_hash,created_at) VALUES (?,?,?,?,?,?)').run(id,`${id}@example.test`,id,'user','initialized',new Date().toISOString());
    db.prepare('INSERT INTO auth_sessions VALUES (?,?,?)').run(createHash('sha256').update(id).digest('hex'),id,Date.now()+3600000);
  }
  const app=express();app.use(express.json());app.use('/api',createApi(db,path.join(dir,'setup.txt')));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const url=`http://127.0.0.1:${(server.address() as any).port}/api/settings`;
  const settings={timer:selectTimerProfile(addTimerProfile(legacy,deep),'deep'),theme:{work:'bg-indigo-900',shortBreak:'bg-yellow-400',longBreak:'bg-green-500'},sound:{enabled:false,type:'https://example.test/sound.mp3',volume:.5,repeatCount:1}};
  const put=(timer:any)=>fetch(url,{method:'PUT',headers:{'Content-Type':'application/json',cookie:'study_session=owner'},body:JSON.stringify({...settings,timer})});
  try {
    assert.equal((await put(settings.timer)).status,200);
    assert.deepEqual(await (await fetch(url,{headers:{cookie:'study_session=owner'}})).json(),settings);
    assert.equal(await (await fetch(url,{headers:{cookie:'study_session=other'}})).json(),null);
    const timer=settings.timer;
    for(const invalid of [
      {...timer,activeProfileId:'missing'}, {...timer,work:22}, {...timer,profiles:[]}, {...timer,profiles:[deep]},
      {...timer,profiles:[...timer.profiles,deep]}, {...timer,profiles:[{...timer.profiles[0],name:'Changed'},deep]},
      {...timer,profiles:[timer.profiles[0],{...deep,shortBreak:-1}]}, {...timer,profiles:[timer.profiles[0],{...deep,name:'x'.repeat(51)}]},
      {...timer,profiles:[timer.profiles[0],...Array.from({length:20},(_,i)=>({...deep,id:`p-${i}`,name:`P ${i}`}))]},
    ])assert.equal((await put(invalid)).status,400);
    db.close();db=openDatabase(file);
    assert.deepEqual(JSON.parse(db.prepare('SELECT timer FROM user_settings WHERE user_id=?').get('owner')!.timer as string),timer);
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));db.close();rmSync(dir,{recursive:true,force:true});}
});

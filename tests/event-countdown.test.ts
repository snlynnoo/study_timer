import test from 'node:test';
import assert from 'node:assert/strict';
import {upcomingEventCountdowns,type CalendarEvent} from '../src/lib/calendarEvents.ts';

const event=(id:string,date:string):CalendarEvent=>({id,date,title:id,notes:'',flag_color:'red',created_at:'',updated_at:''});
test('countdowns include today, exclude past events, and sort across years',()=>{
  const result=upcomingEventCountdowns([event('next year','2027-01-01'),event('past','2026-12-30'),event('today','2026-12-31')],'2026-12-31');
  assert.deepEqual(result.map(({id,remainingDays})=>[id,remainingDays]),[['today',0],['next year',1]]);
});
test('countdowns count calendar days across leap days and daylight saving changes',()=>{
  assert.equal(upcomingEventCountdowns([event('leap','2028-03-01')],'2028-02-28')[0].remainingDays,2);
  assert.equal(upcomingEventCountdowns([event('spring','2027-03-29')],'2027-03-27')[0].remainingDays,2);
  assert.deepEqual(upcomingEventCountdowns([],'2026-12-11'),[]);
});

test('existing events migrate to red without losing event details',async()=>{
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {openDatabase}=await import('../server/database.ts');
  const dir=mkdtempSync(`${tmpdir()}/event-color-migration-`),filename=`${dir}/legacy.sqlite`;
  try {
    const db=openDatabase(filename);
    db.exec('ALTER TABLE calendar_events DROP COLUMN flag_color');
    db.prepare('INSERT INTO users (id,email,name,created_at) VALUES (?,?,?,?)').run('legacy','legacy@example.test','Legacy','2026-12-11');
    db.prepare('INSERT INTO calendar_events (id,user_id,date,title,notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('exam','legacy','2027-01-02','Exam','Bring ID','2026-12-11','2026-12-11');
    db.close();
    const migrated=openDatabase(filename);
    assert.deepEqual({...migrated.prepare('SELECT title,notes,flag_color FROM calendar_events').get()},{title:'Exam',notes:'Bring ID',flag_color:'red'});
    migrated.close();
    const repeated=openDatabase(filename);assert.equal(repeated.prepare('SELECT count(*) AS n FROM calendar_events').get()!.n,1);repeated.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});

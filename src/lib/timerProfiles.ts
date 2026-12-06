import type {TimerProfile,TimerSettings} from '../types';
export const DEFAULT_PROFILE_ID='pomado';
export const MAX_TIMER_PROFILES=20;
const durationKeys=['work','shortBreak','longBreak'] as const;
const validDuration=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=1440;
const validProfile=(profile:any):profile is TimerProfile=>!!profile&&typeof profile.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(profile.id)&&typeof profile.name==='string'&&profile.name===profile.name.trim()&&profile.name.length>0&&profile.name.length<=50&&durationKeys.every(key=>validDuration(profile[key]));

// Legacy settings retain their durations as the user's Pomado profile.
export function normalizeTimerSettings(settings:TimerSettings):TimerSettings & {profiles:TimerProfile[];activeProfileId:string} {
  const defaults={work:25,shortBreak:5,longBreak:15};
  const legacy={id:DEFAULT_PROFILE_ID,name:'Pomado',...Object.fromEntries(durationKeys.map(key=>[key,validDuration(settings[key])?settings[key]:defaults[key]]))} as TimerProfile;
  const profiles=settings.profiles?.length?settings.profiles.map(profile=>({...profile})):[legacy];
  if(!profiles.some(profile=>profile.id===DEFAULT_PROFILE_ID))profiles.unshift(legacy);
  const active=profiles.find(profile=>profile.id===settings.activeProfileId)??profiles[0];
  return {...settings,work:active.work,shortBreak:active.shortBreak,longBreak:active.longBreak,darkModeWhenRunning:settings.darkModeWhenRunning??false,profiles,activeProfileId:active.id};
}
export function selectTimerProfile(settings:TimerSettings,id:string) {
  const normalized=normalizeTimerSettings(settings),profile=normalized.profiles.find(profile=>profile.id===id);
  return profile?{...normalized,activeProfileId:id,work:profile.work,shortBreak:profile.shortBreak,longBreak:profile.longBreak}:normalized;
}
export function updateTimerProfile(settings:TimerSettings,id:string,changes:Partial<Pick<TimerProfile,'work'|'shortBreak'|'longBreak'>>) {
  const normalized=normalizeTimerSettings(settings);
  return selectTimerProfile({...normalized,profiles:normalized.profiles.map(profile=>profile.id===id?{...profile,...changes}:profile)},normalized.activeProfileId);
}
export function addTimerProfile(settings:TimerSettings,profile:TimerProfile) {
  const normalized=normalizeTimerSettings(settings);
  if(normalized.profiles.length>=MAX_TIMER_PROFILES)throw new Error(`You can save up to ${MAX_TIMER_PROFILES} timer profiles.`);
  const added={...profile,name:profile.name.trim()};
  if(!validProfile(added))throw new Error('Enter a profile name and durations between 1 and 1,440 minutes.');
  if(normalized.profiles.some(item=>item.id===added.id||item.name.toLocaleLowerCase()===added.name.toLocaleLowerCase()))throw new Error('Choose a different profile name.');
  return {...normalized,profiles:[...normalized.profiles,added]};
}
export function validTimerProfiles(timer:any):boolean {
  if(timer.profiles===undefined&&timer.activeProfileId===undefined)return true;
  if(!Array.isArray(timer.profiles)||!timer.profiles.length||timer.profiles.length>MAX_TIMER_PROFILES||!timer.profiles.every(validProfile))return false;
  if(new Set(timer.profiles.map((p:TimerProfile)=>p.id)).size!==timer.profiles.length||new Set(timer.profiles.map((p:TimerProfile)=>p.name.toLocaleLowerCase())).size!==timer.profiles.length)return false;
  if(!timer.profiles.some((p:TimerProfile)=>p.id===DEFAULT_PROFILE_ID&&p.name==='Pomado'))return false;
  const active=timer.profiles.find((p:TimerProfile)=>p.id===timer.activeProfileId);
  return !!active&&durationKeys.every(key=>timer[key]===active[key]);
}

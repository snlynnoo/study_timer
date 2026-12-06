export interface ReleaseNote {id:number;version:string;date:string|null;title:string;changes:string[]}

// Append releases with increasing IDs. Published entries keep their IDs and versions.
export const RELEASES:readonly ReleaseNote[]=[
  {id:1,version:'2.0.0',date:null,title:'Your study workspace',changes:[
    'Focus timers with short and long breaks, session history, and study statistics.',
    'A dated task calendar with task achievement tracking and drag-and-drop ordering.',
    'Account settings, administrator user management, and feedback conversations.',
  ]},
  {id:2,version:'2.1.0',date:'2026-12-06',title:'Events, timer profiles, and release updates',changes:[
    'Add calendar events as reminders, with small red flags on their dates. Events stay separate from tasks and achievement totals.',
    'Use + Add and switch between Task and Event without losing your title, date, or notes. Existing entries can be converted too.',
    'Save named timer profiles and choose them from matching dropdowns on Timer and Settings. Started sessions keep their remaining time when you switch profiles.',
    'Find version history under Updates. A sidebar badge lets you know when a new release is ready to read.',
  ]},
];
export const LATEST_RELEASE=RELEASES[RELEASES.length-1];

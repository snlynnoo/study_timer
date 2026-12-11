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
  {id:3,version:'2.2.0',date:'2026-12-11',title:'Event countdowns and colored flags',changes:[
    'See all upcoming calendar events with the number of days remaining, including events in future months. Select an event to open its date.',
    'Choose from five flag colors when adding or editing an event: red, blue, teal, orange, and green. Matching flags help you group events in the calendar and countdown list.',
    'Find the Events flag in the calendar legend. Existing events keep their red flags.',
    'Compare task achievement beside upcoming events on wider screens. The panels stack on smaller screens.',
  ]},
];
export const LATEST_RELEASE=RELEASES[RELEASES.length-1];

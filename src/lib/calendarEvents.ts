import {differenceInCalendarDays,parseISO} from 'date-fns';
export const EVENT_FLAG_COLORS=[
  {value:'red',name:'Red',color:'#dc3545',darkColor:'#ff9a9f'},
  {value:'blue',name:'Blue',color:'#3d62a4',darkColor:'#a4c0f1'},
  {value:'teal',name:'Teal',color:'#779fa1',darkColor:'#abd0d2'},
  {value:'orange',name:'Orange',color:'#f49d37',darkColor:'#ffbf6a'},
  {value:'green',name:'Green',color:'#4b543b',darkColor:'#b5c997'},
] as const;
export type EventFlagColor=typeof EVENT_FLAG_COLORS[number]['value'];
export interface CalendarEvent {id:string;date:string;title:string;notes:string;flag_color:EventFlagColor;created_at:string;updated_at:string}
export const isEventFlagColor=(value:unknown):value is EventFlagColor=>EVENT_FLAG_COLORS.some(option=>option.value===value);
export function eventFlagStyle(value:unknown) {
  const option=EVENT_FLAG_COLORS.find(option=>option.value===value)??EVENT_FLAG_COLORS[0];
  return {'--event-flag-color':option.color,'--event-flag-dark-color':option.darkColor};
}
export function upcomingEventCountdowns(events:readonly CalendarEvent[],today:string) {
  return events.filter(event=>event.date>=today).map(event=>({...event,remainingDays:differenceInCalendarDays(parseISO(event.date),parseISO(today))}))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}

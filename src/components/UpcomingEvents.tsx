import React,{useEffect,useState} from 'react';
import {format,parseISO} from 'date-fns';
import {Flag,CalendarClock,RefreshCw} from 'lucide-react';
import {api} from '../lib/api';
import {upcomingEventCountdowns,eventFlagStyle,type CalendarEvent} from '../lib/calendarEvents';

export default function UpcomingEvents({revision,disabled,onSelect}:{revision:number;disabled:boolean;onSelect:(date:string)=>void}) {
  const [today,setToday]=useState(()=>format(new Date(),'yyyy-MM-dd'));
  const [events,setEvents]=useState<CalendarEvent[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const update=()=>setToday(format(new Date(),'yyyy-MM-dd'));
    const interval=setInterval(update,60000);window.addEventListener('focus',update);
    return()=>{clearInterval(interval);window.removeEventListener('focus',update);};
  },[]);
  useEffect(()=>{
    let cancelled=false;setLoading(true);setError('');
    api<CalendarEvent[]>(`/events?from=${today}&to=9999-12-31`).then(items=>{if(!cancelled)setEvents(items);})
      .catch(error=>{if(!cancelled)setError(error.message);})
      .finally(()=>{if(!cancelled)setLoading(false);});
    return()=>{cancelled=true;};
  },[today,revision,refresh]);
  const upcoming=upcomingEventCountdowns(events,today);
  return <section className="upcoming-events" aria-labelledby="upcoming-events-heading" aria-busy={loading}>
    <header><h2 id="upcoming-events-heading"><CalendarClock size={21}/>Upcoming events</h2><p>Days remaining · all upcoming calendar events</p></header>
    {loading?<p className="upcoming-events-empty" role="status">Loading upcoming events…</p>:error?<div className="upcoming-events-empty"><p role="alert">{error}</p><button className="upcoming-events-retry" onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={15}/>Retry</button></div>:upcoming.length?<ul className="upcoming-event-list">{upcoming.map(event=><li key={event.id}><button type="button" disabled={disabled} onClick={()=>onSelect(event.date)} aria-label={`View ${event.title}, ${event.remainingDays===0?'today':`${event.remainingDays} ${event.remainingDays===1?'day':'days'} remaining`}`}>
      <Flag className="event-flag" style={eventFlagStyle(event.flag_color)} fill="currentColor" size={17}/><span className="upcoming-event-description"><strong>{event.title}</strong><time dateTime={event.date}>{format(parseISO(event.date),'MMM d, yyyy')}</time></span>
      <span className="event-countdown"><strong>{event.remainingDays}</strong><span>{event.remainingDays===0?'Today':event.remainingDays===1?'day left':'days left'}</span></span>
    </button></li>)}</ul>:<div className="upcoming-events-empty"><Flag size={28}/><p>No upcoming events.</p><p>Use + Add and choose Event to mark a date.</p></div>}
  </section>;
}

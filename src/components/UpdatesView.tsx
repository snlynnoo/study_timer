import React,{useEffect,useRef,useState} from 'react';
import {Bell,Check,RefreshCw,Sparkles} from 'lucide-react';
import {api} from '../lib/api';
import type {ReleaseNote} from '../../server/releaseHistory';

interface ReleaseHistory {items:ReleaseNote[];through_id:number;seen_through_id:number}
export default function UpdatesView({onUnreadChange}:{key?:string;onUnreadChange:(count:number)=>void}) {
  const [history,setHistory]=useState<ReleaseHistory|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [seenError,setSeenError]=useState('');
  const [refresh,setRefresh]=useState(0);
  const onCount=useRef(onUnreadChange);
  onCount.current=onUnreadChange;
  useEffect(()=>{
    let cancelled=false;
    setLoading(true);setError('');setSeenError('');
    async function load() {
      try {
        const result=await api<ReleaseHistory>('/updates');
        if(cancelled)return;
        setHistory(result);setLoading(false);
        try {
          const {count}=await api<{count:number}>('/updates/seen',{method:'POST',body:JSON.stringify({through_id:result.through_id})});
          if(!cancelled)onCount.current(count);
        }catch(error:any){if(!cancelled)setSeenError(`Your updates are loaded, but could not be marked as read. ${error.message}`);}
      }catch(error:any){if(!cancelled){setError(error.message);setLoading(false);}}
    }
    void load();
    return()=>{cancelled=true;};
  },[refresh]);
  return <section className="updates-page" aria-labelledby="updates-heading">
    <header className="updates-heading"><div><h1 id="updates-heading">Updates</h1><p>What’s new in your study workspace.</p></div><button className="feedback-secondary" disabled={loading} onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={16}/>Refresh</button></header>
    {error&&<p className="todo-error" role="alert">{error}</p>}
    {seenError&&<p className="todo-error" role="alert">{seenError} Use Refresh to try again.</p>}
    {loading?<p className="updates-status" role="status">Loading updates…</p>:history&&<>
      <p className="updates-summary"><Bell size={16}/>{history.items.length} releases · Latest version {history.items[0]?.version}</p>
      <div className="updates-list">{history.items.map((release,index)=><article className={`update-card ${index===0?'latest-update':''}`} key={release.id} aria-labelledby={`release-${release.id}`}>
        <div className="update-meta"><span className="update-version">v{release.version}</span>{index===0&&<span className="update-latest"><Sparkles size={13}/>Latest</span>}{release.id>history.seen_through_id&&<span className="update-new">New</span>}{release.date?<time dateTime={release.date}>{new Date(`${release.date}T12:00:00`).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</time>:<span className="update-earlier">Earlier release</span>}</div>
        <h2 id={`release-${release.id}`}>{release.title}</h2>
        <ul>{release.changes.map(change=><li key={change}><Check size={15}/><span>{change}</span></li>)}</ul>
      </article>)}</div>
    </>}
  </section>;
}

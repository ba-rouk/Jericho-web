"use client";
import {useEffect,useMemo,useRef,useState} from "react";

type Props={value:string;onChange:(value:string)=>void;theme?:"member"|"public";placeholder?:string;disabled?:boolean;minuteStep?:5|10|15|30;};
const pad=(value:number)=>String(value).padStart(2,"0");
export default function CustomTimePicker({value,onChange,theme="member",placeholder="Choose time",disabled=false,minuteStep=5}:Props){
 const [open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null);
 const parsed=/^(\d{2}):(\d{2})$/.exec(value||"");
 const selectedHour=parsed?Math.min(23,Number(parsed[1])):18;
 const selectedMinute=parsed?Math.min(59,Number(parsed[2])):0;
 const [hour,setHour]=useState(selectedHour),[minute,setMinute]=useState(selectedMinute);
 useEffect(()=>{setHour(selectedHour);setMinute(selectedMinute);},[selectedHour,selectedMinute]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
 },[open]);
 const minutes=useMemo(()=>Array.from({length:60/minuteStep},(_,index)=>index*minuteStep),[minuteStep]);
 const formatted=value&&parsed?new Date(2000,0,1,selectedHour,selectedMinute).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):"";
 const chooseHour=(next:number)=>{setHour(next);onChange(pad(next)+":"+pad(minute));};
 const chooseMinute=(next:number)=>{setMinute(next);onChange(pad(hour)+":"+pad(next));};
 return <div ref={root} className={["custom-time-picker","custom-picker",theme==="public"?"custom-picker-public":"custom-picker-member"].join(" ")}>
  <button type="button" className="custom-picker-trigger" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(current=>!current)}>
   <span className={value?"custom-picker-value":"custom-picker-placeholder"}>{formatted||placeholder}</span><span className="custom-picker-icon" aria-hidden="true">◷</span>
  </button>
  {open&&<>
   <button type="button" className="custom-picker-backdrop" aria-label="Close time picker" onClick={()=>setOpen(false)}/>
   <section className="custom-picker-popover custom-time-popover" role="dialog" aria-label="Choose a time">
    <header className="custom-picker-heading"><strong>Choose time</strong><button type="button" onClick={()=>setOpen(false)} aria-label="Close time picker">×</button></header>
    <div className="custom-time-summary"><strong>{pad(hour)}:{pad(minute)}</strong><span>{new Date(2000,0,1,hour,minute).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}</span></div>
    <div className="custom-time-columns">
     <div><span className="custom-time-label">Hour</span><div className="custom-time-options">{Array.from({length:24},(_,index)=><button type="button" key={index} className={hour===index?"is-selected":""} aria-pressed={hour===index} onClick={()=>chooseHour(index)}>{pad(index)}</button>)}</div></div>
     <div><span className="custom-time-label">Minute</span><div className="custom-time-options">{minutes.map(item=><button type="button" key={item} className={minute===item?"is-selected":""} aria-pressed={minute===item} onClick={()=>chooseMinute(item)}>{pad(item)}</button>)}</div></div>
    </div>
    <footer className="custom-time-footer"><button type="button" onClick={()=>{onChange("");setOpen(false);}}>Clear</button><button type="button" className="is-primary" onClick={()=>setOpen(false)}>Done</button></footer>
   </section>
  </>}
 </div>;
}

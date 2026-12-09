"use client";
import {useEffect,useMemo,useRef,useState} from "react";

type Props={value:string;onChange:(value:string)=>void;theme?:"member"|"public";placeholder?:string;required?:boolean;min?:string;max?:string;disabled?:boolean;};
const weekdays=["Su","Mo","Tu","We","Th","Fr","Sa"];
function parseDate(value:string){const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);if(!match)return null;const date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));return Number.isNaN(date.getTime())?null:date;}
function dateValue(date:Date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");}
function sameDay(a:Date,b:Date){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
export default function CustomDatePicker({value,onChange,theme="member",placeholder="Choose date",required=false,min,max,disabled=false}:Props){
 const selected=useMemo(()=>parseDate(value),[value]);
 const [open,setOpen]=useState(false);
 const [month,setMonth]=useState(()=>{const initial=parseDate(value)||new Date();return new Date(initial.getFullYear(),initial.getMonth(),1);});
 const root=useRef<HTMLDivElement>(null);
 const minimum=useMemo(()=>min?parseDate(min):null,[min]),maximum=useMemo(()=>max?parseDate(max):null,[max]);
 useEffect(()=>{if(selected)setMonth(new Date(selected.getFullYear(),selected.getMonth(),1));},[selected]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
 },[open]);
 const firstDay=new Date(month.getFullYear(),month.getMonth(),1).getDay();
 const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const today=new Date();
 const cells=Array.from({length:firstDay},(_,index)=>({key:"blank-"+index,date:null as Date|null})).concat(
  Array.from({length:daysInMonth},(_,index)=>({key:dateValue(new Date(month.getFullYear(),month.getMonth(),index+1)),date:new Date(month.getFullYear(),month.getMonth(),index+1)}))
 );
 const format=(date:Date)=>date.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
 const shiftMonth=(amount:number)=>setMonth(current=>new Date(current.getFullYear(),current.getMonth()+amount,1));
 const disabledDay=(date:Date)=>Boolean((minimum&&date<new Date(minimum.getFullYear(),minimum.getMonth(),minimum.getDate()))||(maximum&&date>new Date(maximum.getFullYear(),maximum.getMonth(),maximum.getDate())));
 return <div ref={root} className={["custom-date-picker","custom-picker",theme==="public"?"custom-picker-public":"custom-picker-member"].join(" ")}>
  <button type="button" className="custom-picker-trigger" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-required={required} onClick={()=>setOpen(value=>!value)}>
   <span className={selected?"custom-picker-value":"custom-picker-placeholder"}>{selected?format(selected):placeholder}</span><span className="custom-picker-icon" aria-hidden="true">▦</span>
  </button>
  {open&&<>
   <button type="button" className="custom-picker-backdrop" aria-label="Close date picker" onClick={()=>setOpen(false)}/>
   <section className="custom-picker-popover custom-date-popover" role="dialog" aria-label="Choose a date">
    <header className="custom-picker-heading"><strong>Choose date</strong><button type="button" onClick={()=>setOpen(false)} aria-label="Close date picker">×</button></header>
    <div className="custom-date-month-nav"><button type="button" onClick={()=>shiftMonth(-1)} aria-label="Previous month">‹</button><strong>{month.toLocaleDateString(undefined,{month:"long",year:"numeric"})}</strong><button type="button" onClick={()=>shiftMonth(1)} aria-label="Next month">›</button></div>
    <div className="custom-date-grid" role="grid" aria-label={month.toLocaleDateString(undefined,{month:"long",year:"numeric"})}>
     {weekdays.map(day=><span className="custom-date-weekday" key={day}>{day}</span>)}
     {cells.map(cell=>cell.date?<button type="button" role="gridcell" key={cell.key} aria-selected={Boolean(selected&&sameDay(selected,cell.date))} disabled={disabledDay(cell.date)} className={["custom-date-day",selected&&sameDay(selected,cell.date)?"is-selected":"",sameDay(today,cell.date)?"is-today":""].filter(Boolean).join(" ")} onClick={()=>{onChange(dateValue(cell.date!));setOpen(false);}}>{cell.date.getDate()}</button>:<span className="custom-date-empty" key={cell.key}/>)}
    </div>
    <footer className="custom-date-footer"><button type="button" className="custom-date-today" disabled={disabledDay(today)} onClick={()=>{onChange(dateValue(today));setOpen(false);}}>Today</button><button type="button" className="custom-date-clear" onClick={()=>{onChange("");setOpen(false);}}>Clear</button></footer>
   </section>
  </>}
 </div>;
}

"use client";
import {useEffect,useMemo,useRef,useState} from "react";

export type SelectOption={value:string;label:string;disabled?:boolean};
type Props={
 value:string;options:SelectOption[];onChange:(value:string)=>void;placeholder?:string;
 theme?:"member"|"public";searchable?:boolean;disabled?:boolean;className?:string;ariaLabel?:string;
};
export default function CustomSelect({value,options,onChange,placeholder="Choose an option",theme="member",searchable=false,disabled=false,className="",ariaLabel}:Props){
 const [open,setOpen]=useState(false),[query,setQuery]=useState("");
 const root=useRef<HTMLDivElement>(null),searchInput=useRef<HTMLInputElement>(null);
 const selected=options.find(option=>option.value===value);
 const visible=useMemo(()=>searchable?options.filter(option=>option.label.toLowerCase().includes(query.toLowerCase())):options,[options,query,searchable]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);setQuery("");}};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
  if(searchable)requestAnimationFrame(()=>searchInput.current?.focus());
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
 },[open,searchable]);
 return <div ref={root} className={["custom-select",theme==="public"?"custom-select-public":"custom-select-member",className].filter(Boolean).join(" ")}>
  <button type="button" className="custom-select-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel} onClick={()=>{setOpen(state=>!state);setQuery("");}}>
   <span className={selected?"custom-select-value":"custom-select-placeholder"}>{selected?.label||placeholder}</span><span className="custom-select-chevron" aria-hidden="true">⌄</span>
  </button>
  {open&&<><button type="button" className={["custom-select-sheet-backdrop",theme==="public"?"is-public":"is-member"].join(" ")} aria-label="Close dropdown" onClick={()=>{setOpen(false);setQuery("");}}/><div className="custom-select-popover" role="listbox">
   {searchable&&<input ref={searchInput} className="custom-select-search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search options…" aria-label="Search options"/>}
   <div className="custom-select-options">{visible.length?visible.map(option=><button type="button" role="option" aria-selected={option.value===value} disabled={option.disabled} key={option.value} className={option.value===value?"is-selected":""} onClick={()=>{onChange(option.value);setOpen(false);setQuery("");}}><span>{option.label}</span>{option.value===value&&<span className="custom-select-check" aria-hidden="true">✓</span>}</button>):<p className="custom-select-empty">No matching options</p>}</div>
  </div></>}
 </div>;
}

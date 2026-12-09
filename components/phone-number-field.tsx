"use client";
import {useEffect,useMemo,useRef,useState} from "react";

type CountryCode={name:string;flag:string;code:string};
const countryCodes:CountryCode[]=[
 {name:"Rwanda",flag:"🇷🇼",code:"+250"},{name:"Kenya",flag:"🇰🇪",code:"+254"},{name:"Uganda",flag:"🇺🇬",code:"+256"},{name:"Tanzania",flag:"🇹🇿",code:"+255"},{name:"Burundi",flag:"🇧🇮",code:"+257"},
 {name:"United States / Canada",flag:"🇺🇸",code:"+1"},{name:"United Kingdom",flag:"🇬🇧",code:"+44"},{name:"France",flag:"🇫🇷",code:"+33"},{name:"Germany",flag:"🇩🇪",code:"+49"},{name:"Belgium",flag:"🇧🇪",code:"+32"},{name:"Netherlands",flag:"🇳🇱",code:"+31"},{name:"Sweden",flag:"🇸🇪",code:"+46"},{name:"Norway",flag:"🇳🇴",code:"+47"},{name:"Switzerland",flag:"🇨🇭",code:"+41"},
 {name:"South Africa",flag:"🇿🇦",code:"+27"},{name:"Nigeria",flag:"🇳🇬",code:"+234"},{name:"Ghana",flag:"🇬🇭",code:"+233"},{name:"Ethiopia",flag:"🇪🇹",code:"+251"},{name:"South Sudan",flag:"🇸🇸",code:"+211"},{name:"Egypt",flag:"🇪🇬",code:"+20"},
 {name:"United Arab Emirates",flag:"🇦🇪",code:"+971"},{name:"Saudi Arabia",flag:"🇸🇦",code:"+966"},{name:"India",flag:"🇮🇳",code:"+91"},{name:"Pakistan",flag:"🇵🇰",code:"+92"},{name:"China",flag:"🇨🇳",code:"+86"},{name:"Japan",flag:"🇯🇵",code:"+81"},{name:"South Korea",flag:"🇰🇷",code:"+82"},
 {name:"Australia",flag:"🇦🇺",code:"+61"},{name:"New Zealand",flag:"🇳🇿",code:"+64"},{name:"Brazil",flag:"🇧🇷",code:"+55"},{name:"Mexico",flag:"🇲🇽",code:"+52"},{name:"Ireland",flag:"🇮🇪",code:"+353"},{name:"Spain",flag:"🇪🇸",code:"+34"},{name:"Italy",flag:"🇮🇹",code:"+39"},{name:"Portugal",flag:"🇵🇹",code:"+351"}
];
function splitPhone(value:string){
 const trimmed=(value||"").trim();
 if(!trimmed)return {code:"+250",number:""};
 const match=[...countryCodes].sort((a,b)=>b.code.length-a.code.length).find(country=>trimmed.startsWith(country.code));
 return match?{code:match.code,number:trimmed.slice(match.code.length).replace(/\D/g,"")}: {code:"+250",number:trimmed.replace(/^\+/,"").replace(/\D/g,"")};
}
export default function PhoneNumberField({label,value,onChange,required=false,placeholder="Phone number",theme="member"}:{label:string;value:string;onChange:(value:string)=>void;required?:boolean;placeholder?:string;theme?:"member"|"public"}){
 const parsed=useMemo(()=>splitPhone(value),[value]);
 const [code,setCode]=useState(parsed.code),[number,setNumber]=useState(parsed.number),[open,setOpen]=useState(false),[search,setSearch]=useState("");
 const root=useRef<HTMLDivElement>(null),searchInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{setCode(parsed.code);setNumber(parsed.number);},[parsed.code,parsed.number]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);setSearch("");}};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
  requestAnimationFrame(()=>searchInput.current?.focus());
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
 },[open]);
 const selected=countryCodes.find(country=>country.code===code)??countryCodes[0];
 const matches=countryCodes.filter(country=>(country.name+" "+country.code).toLowerCase().includes(search.toLowerCase())).slice(0,24);
 const publish=(nextCode:string,nextNumber:string)=>onChange(nextNumber?nextCode+nextNumber.replace(/\D/g,""):"");
 const close=()=>{setOpen(false);setSearch("");};
 return <div ref={root} className={["phone-number-field",theme==="public"?"phone-number-field-public":"phone-number-field-member"].join(" ")}>
  <span className="field-label-text">{label}</span>
  <div className="phone-number-control">
   <div className="phone-code-wrap">
    <button type="button" className="phone-code-trigger" aria-label="Choose country calling code" aria-expanded={open} onClick={()=>{setOpen(current=>!current);setSearch("");}}><span>{selected.flag}</span><strong>{selected.code}</strong><span aria-hidden="true">⌄</span></button>
    {open&&<>
     <button type="button" className="phone-code-sheet-backdrop" aria-label="Close country code picker" onClick={close}/>
     <div className="phone-code-popover" role="dialog" aria-label="Choose country calling code">
      <div className="phone-code-popover-head"><strong>Country calling code</strong><button type="button" onClick={close} aria-label="Close country code picker">×</button></div>
      <input ref={searchInput} value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search country or code" aria-label="Search country codes"/>
      <div className="phone-code-options" role="listbox" aria-label="Countries">
       {matches.map(country=><button type="button" role="option" aria-selected={country.code===code} key={country.name} onClick={()=>{setCode(country.code);publish(country.code,number);close();}}><span>{country.flag} {country.name}</span><strong>{country.code}</strong></button>)}
       {!matches.length&&<p className="phone-code-empty">No matching countries</p>}
      </div>
     </div>
    </>}
   </div>
   <input type="tel" inputMode="numeric" autoComplete="tel-national" required={required} value={number} onChange={event=>{const next=event.target.value.replace(/[^\d\s()-]/g,"");setNumber(next);publish(code,next);}} placeholder={placeholder} aria-label={label}/>
  </div>
 </div>;
}

"use client";
export type RoleChoice={value:string;label:string;description?:string};
export default function RoleCheckboxPicker({options,value,onChange,disabledValues=[],theme="member"}:{options:RoleChoice[];value:string[];onChange:(value:string[])=>void;disabledValues?:string[];theme?:"member"|"public"}){
 const toggle=(role:string,checked:boolean)=>onChange(checked?[...new Set([...value,role])]:value.filter(item=>item!==role));
 return <div className={["role-checkbox-picker",theme==="public"?"role-picker-public":"role-picker-member"].join(" ")}>
  {options.map(option=><label className={["role-checkbox-option",value.includes(option.value)?"is-checked":""].join(" ")} key={option.value}>
   <input type="checkbox" checked={value.includes(option.value)} disabled={disabledValues.includes(option.value)} onChange={event=>toggle(option.value,event.target.checked)}/>
   <span className="role-checkbox-copy"><strong>{option.label}</strong>{option.description&&<small>{option.description}</small>}</span>
   <span className="role-checkbox-mark" aria-hidden="true">{value.includes(option.value)?"✓":""}</span>
  </label>)}
 </div>;
}

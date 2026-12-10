"use client";

import {useId,useState} from "react";

type PasswordFieldProps={
 label:string;
 value:string;
 onChange:(value:string)=>void;
 placeholder?:string;
 autoComplete?:"current-password"|"new-password";
 minLength?:number;
 required?:boolean;
 disabled?:boolean;
};

export default function PasswordField({
 label,value,onChange,placeholder,autoComplete="current-password",minLength=8,required=true,disabled=false
}:PasswordFieldProps){
 const id=useId();
 const [visible,setVisible]=useState(false);
 return <label className="field-label password-field" htmlFor={id}>
  <span>{label}</span>
  <span className="password-input-wrap">
   <input id={id} className="form-field" type={visible?"text":"password"} value={value}
    onChange={event=>onChange(event.target.value)} placeholder={placeholder}
    autoComplete={autoComplete} minLength={minLength} required={required} disabled={disabled}/>
   <button type="button" className="password-visibility-toggle" onClick={()=>setVisible(current=>!current)}
    aria-label={visible?"Hide "+label.toLowerCase():"Show "+label.toLowerCase()}
    aria-pressed={visible} title={visible?"Hide password":"Show password"}>
    {visible?<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3 21 21M10.6 6.2A10.5 10.5 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.7M6.2 6.3C3.8 7.8 2.5 12 2.5 12S6 18 12 18c1.3 0 2.4-.3 3.5-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
     :<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="3"/></svg>}
   </button>
  </span>
 </label>;
}

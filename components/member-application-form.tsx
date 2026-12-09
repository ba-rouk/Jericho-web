"use client";
import {FormEvent,useCallback,useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import PhoneNumberField from "@/components/phone-number-field";
import CustomSelect from "@/components/custom-select";

type ChoirRule={id:string;title:string;body:string};

export default function MemberApplicationForm(){
 const router=useRouter();
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[whatsapp,setWhatsapp]=useState(""),[sameAsPhone,setSameAsPhone]=useState(false);
 useEffect(()=>{void createClient().auth.getUser().then(({data})=>{if(data.user?.email)setEmail(current=>current||data.user?.email||"");});},[]);
 const [part,setPart]=useState("other"),[message,setMessage]=useState(""),[accepted,setAccepted]=useState<string[]>([]);
 const [rules,setRules]=useState<ChoirRule[]>([]),[rulesLoading,setRulesLoading]=useState(true),[rulesError,setRulesError]=useState("");
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const loadRules=useCallback(async()=>{
  setRulesLoading(true);
  try{
   const response=await fetch("/api/choir-rules?refresh="+Date.now(),{cache:"no-store",headers:{"Cache-Control":"no-cache"}});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||"Choir rules could not be loaded.");
   const nextRules=Array.isArray(result.rules)?result.rules as ChoirRule[]:[];
   setRules(nextRules);
   setAccepted(current=>current.filter(id=>nextRules.some(rule=>rule.id===id)));
   setRulesError("");
  }catch(error){setRulesError(error instanceof Error?error.message:"Choir rules could not be loaded.");}
  finally{setRulesLoading(false);}
 },[]);
 useEffect(()=>{
  void loadRules();
  const refreshOnReturn=()=>void loadRules();
  window.addEventListener("focus",refreshOnReturn);
  return()=>window.removeEventListener("focus",refreshOnReturn);
 },[loadRules]);
 function toggle(ruleId:string,checked:boolean){setAccepted(old=>checked?[...new Set([...old,ruleId])]:old.filter(x=>x!==ruleId));}
 function updatePhone(value:string){setPhone(value);if(sameAsPhone)setWhatsapp(value);}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");
  try{
   if(rulesLoading||rulesError||!rules.length)throw new Error("The active choir rules are not available yet. Please try again later.");
   if(accepted.length!==rules.length)throw new Error("Please read and agree to every active choir rule before continuing.");
   if(!/^\+\d{7,15}$/.test(phone))throw new Error("Enter a valid phone number, including its country calling code.");
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error("Sign in with your public account before applying.");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw new Error("Enter a valid email address.");
   const agreement=rules.map((rule,index)=>`${index+1}. ${rule.title} — ${rule.body}`).join("\n");
   const response=await fetch("/api/member/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:name.trim(),email:email.trim(),phoneNumber:phone,whatsappNumber:(sameAsPhone?phone:whatsapp).trim(),voicePart:part,message:message.trim(),rulesAgreed:true,acceptedRuleIds:accepted,rulesAgreement:agreement})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||"Could not submit application.");
   setStatus("Application submitted. The choir manager has been notified and will review your details before membership is activated.");
   setName("");setEmail(user.email||"");setPhone("");setWhatsapp("");setSameAsPhone(false);setMessage("");setAccepted([]);
   router.replace("/member/profile");
  }catch(err){setStatus(err instanceof Error?err.message:"Could not submit application.");}
  finally{setBusy(false);}
 }
 return <form className="application-form" onSubmit={submit}>
  <label className="field-label">Full name<input className="form-field" required maxLength={120} value={name} onChange={e=>setName(e.target.value)} autoComplete="name"/></label>
  <label className="field-label">Email address<input className="form-field" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com"/></label>
  <PhoneNumberField theme="public" label="Phone number" value={phone} onChange={updatePhone} required placeholder="Enter phone number"/>
  <PhoneNumberField theme="public" label="WhatsApp number" value={whatsapp} onChange={value=>{setWhatsapp(value);setSameAsPhone(false);}} placeholder="Enter WhatsApp number"/>
  <label className="same-phone-option"><input type="checkbox" checked={sameAsPhone} onChange={e=>{setSameAsPhone(e.target.checked);if(e.target.checked)setWhatsapp(phone);}}/><span>Same as phone number</span></label>
  <label className="field-label">Voice part<CustomSelect theme="public" value={part} onChange={setPart} options={[{value:"soprano",label:"Soprano"},{value:"alto",label:"Alto"},{value:"tenor",label:"Tenor"},{value:"bass",label:"Bass"},{value:"other",label:"Not sure / Other"}]}/></label>
  <label className="field-label">Tell us about yourself<textarea className="form-field" rows={4} maxLength={1500} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Your experience, motivation or anything the choir should know…"/></label>
  <section className="choir-rules"><div className="choir-rules-heading"><div><span className="eyebrow">CHOIR COMMITMENT</span><h3>Read and agree to our choir rules</h3></div><button type="button" className="button button-secondary" onClick={()=>void loadRules()} disabled={rulesLoading}>{rulesLoading?"Refreshing…":"Refresh rules"}</button></div>
   {rulesLoading&&<p className="auth-muted">Loading the current choir rules…</p>}
   {rulesError&&<p className="auth-error" role="alert">{rulesError}</p>}
   {!rulesLoading&&!rulesError&&!rules.length&&<p className="auth-muted">No active choir rules have been published yet. Applications will reopen when the checklist is available.</p>}
   {rules.map((rule,index)=><label className="rule-check" key={rule.id}><input type="checkbox" checked={accepted.includes(rule.id)} onChange={e=>toggle(rule.id,e.target.checked)}/><span><strong>{index+1}. {rule.title}</strong><small>{rule.body}</small></span></label>)}
   {rules.length>0&&<p className="auth-muted">{accepted.length} of {rules.length} rules accepted</p>}
  </section>
  <button className="button button-primary button-full" disabled={busy||rulesLoading||!!rulesError||!rules.length||accepted.length!==rules.length}>{busy?"Submitting…":"Agree and submit application"}</button>
  {status&&<p role="status" className="auth-success">{status}</p>}
 </form>;
}

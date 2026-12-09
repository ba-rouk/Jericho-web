"use client";
import {FormEvent,useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import PhoneNumberField from "@/components/phone-number-field";
import CustomSelect from "@/components/custom-select";

const rules=[
 ["Be on time","Arrive early enough to settle, warm up and be ready when rehearsal or an event begins."],
 ["Come prepared","Learn assigned music, bring required materials and practise your part before rehearsals."],
 ["Listen to the director","Follow musical direction, rehearsal instructions and agreed choir arrangements."],
 ["Phones on silent","Keep phones silent and avoid distractions during rehearsals, worship and performances."],
 ["Dress code","Follow the agreed dress code for services, performances, travel and official choir activities."],
 ["Look after your voice","Warm up appropriately, stay hydrated, rest when needed and communicate vocal strain."],
 ["Respect one another","Treat every member with dignity; welcome differences and resolve disagreements respectfully."],
 ["Pay contributions on time","Meet agreed choir contributions by deadlines or communicate privately if support is needed."],
 ["Read announcements","Check official choir announcements regularly and respond when a reply is requested."],
 ["Represent the choir well","Act responsibly and respectfully when wearing the choir identity or representing the group."]
] as const;

export default function MemberApplicationForm(){
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[whatsapp,setWhatsapp]=useState(""),[sameAsPhone,setSameAsPhone]=useState(false);
 useEffect(()=>{void createClient().auth.getUser().then(({data})=>{if(data.user?.email)setEmail(current=>current||data.user?.email||"");});},[]);
 const [part,setPart]=useState("other"),[message,setMessage]=useState(""),[accepted,setAccepted]=useState<string[]>([]);
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 function toggle(rule:string,checked:boolean){setAccepted(old=>checked?[...old,rule]:old.filter(x=>x!==rule));}
 function updatePhone(value:string){setPhone(value);if(sameAsPhone)setWhatsapp(value);}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");
  try{
   if(accepted.length!==rules.length)throw new Error("Please read and agree to all choir rules before continuing.");
   if(!/^\+\d{7,15}$/.test(phone))throw new Error("Enter a valid phone number, including its country calling code.");
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error("Sign in with your public account before applying.");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw new Error("Enter a valid email address.");
   const agreement=rules.map(([title,description],index)=>`${index+1}. ${title} — ${description}`).join("\n");
   const response=await fetch("/api/member/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:name.trim(),email:email.trim(),phoneNumber:phone,whatsappNumber:(sameAsPhone?phone:whatsapp).trim(),voicePart:part,message:message.trim(),rulesAgreed:true,rulesAgreement:agreement})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||"Could not submit application.");
   setStatus("Application submitted. The choir manager has been notified and will review your details before membership is activated.");
   setName("");setEmail(user.email||"");setPhone("");setWhatsapp("");setSameAsPhone(false);setMessage("");setAccepted([]);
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
  <section className="choir-rules"><span className="eyebrow">CHOIR COMMITMENT</span><h3>Read and agree to our choir rules</h3><p>These expectations support discipline, unity and musical growth. The discipline committee may review and update the wording as choir needs evolve.</p>
   {rules.map(([title,description],i)=><label className="rule-check" key={title}><input type="checkbox" checked={accepted.includes(title)} onChange={e=>toggle(title,e.target.checked)}/><span><strong>{i+1}. {title}</strong><small>{description}</small></span></label>)}
   <p className="auth-muted">{accepted.length} of {rules.length} rules accepted</p>
  </section>
  <button className="button button-primary button-full" disabled={busy||accepted.length!==rules.length}>{busy?"Submitting…":"Agree and submit application"}</button>
  {status&&<p role="status" className="auth-success">{status}</p>}
 </form>;
}

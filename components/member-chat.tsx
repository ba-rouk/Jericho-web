"use client";

import {useEffect,useMemo,useRef,useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";

type MemberContact={id:string;full_name:string;avatar_url:string|null;voice_part:string|null};
type ChatMessage={id:string;conversation_id:string;sender_id:string;body:string|null;message_type:string;created_at:string};

function initials(name:string){
 return name.trim().split(/\s+/).slice(0,2).map(part=>part[0]||"").join("").toUpperCase()||"JB";
}
function Avatar({member,size="large"}:{member:Pick<MemberContact,"full_name"|"avatar_url">;size?:"small"|"large"}){
 return <span className={"member-chat-avatar "+(size==="small"?"avatar-small":"")}>
  {member.avatar_url?<img src={member.avatar_url} alt="" loading="lazy"/>:initials(member.full_name)}
 </span>;
}
function clock(value:string){
 return new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
}

export default function MemberChat({currentUserId,initialMembers}:{currentUserId:string;initialMembers:MemberContact[]}){
 const db=useMemo(()=>createClient() as any,[]);
 const [members]=useState(initialMembers);
 const [search,setSearch]=useState("");
 const [selectedMember,setSelectedMember]=useState<MemberContact|null>(null);
 const [conversationId,setConversationId]=useState("");
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [draft,setDraft]=useState("");
 const [loadingMessages,setLoadingMessages]=useState(false);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const bottomRef=useRef<HTMLDivElement|null>(null);

 const visibleMembers=useMemo(()=>members.filter(member=>member.full_name.toLowerCase().includes(search.trim().toLowerCase())),[members,search]);

 const openConversation=async(member:MemberContact)=>{
  if(selectedMember?.id===member.id&&conversationId)return;
  setError("");
  setSelectedMember(member);
  setConversationId("");
  setMessages([]);
  setLoadingMessages(true);
  try{
   const {data,error:rpcError}=await db.rpc("get_or_create_direct_conversation",{p_other_user:member.id});
   if(rpcError)throw rpcError;
   if(!data)throw new Error("The conversation could not be opened.");
   setConversationId(String(data));
  }catch(e){
   setLoadingMessages(false);
   setError(e instanceof Error?e.message:"Unable to open this conversation.");
  }
 };

 useEffect(()=>{
  if(!conversationId)return;
  let alive=true;
  const load=async()=>{
   try{
    const {data,error:queryError}=await db.from("messages")
     .select("id,conversation_id,sender_id,body,message_type,created_at")
     .eq("conversation_id",conversationId).is("deleted_at",null)
     .order("created_at",{ascending:true}).limit(250);
    if(queryError)throw queryError;
    if(alive){
     setMessages((data??[]) as ChatMessage[]);
     const {error:readError}=await db.rpc("mark_conversation_read",{p_conversation_id:conversationId});
     if(readError)console.error("Could not mark conversation as read:",readError);
     else window.dispatchEvent(new Event("jericho:chat-unread-refresh"));
    }
   }catch(e){
    if(alive)setError(e instanceof Error?e.message:"Messages could not be loaded.");
   }finally{
    if(alive)setLoadingMessages(false);
   }
  };
  const channel=db.channel("direct-messages-"+conversationId)
   .on("postgres_changes",{event:"*",schema:"public",table:"messages",filter:"conversation_id=eq."+conversationId},()=>{void load();})
   .subscribe();
  void load();
  return()=>{alive=false;void db.removeChannel(channel);};
 },[conversationId,db]);

 useEffect(()=>{
  document.body.classList.toggle("member-chat-fullscreen",Boolean(selectedMember));
  return()=>document.body.classList.remove("member-chat-fullscreen");
 },[selectedMember]);

 useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth",block:"end"});},[messages]);

 const sendMessage=async(event:FormEvent)=>{
  event.preventDefault();
  const body=draft.trim();
  if(!body||!conversationId||sending)return;
  setSending(true);setError("");
  try{
   const {data,error:insertError}=await db.from("messages").insert({
    conversation_id:conversationId,sender_id:currentUserId,message_type:"text",body
   }).select("id,conversation_id,sender_id,body,message_type,created_at").single();
   if(insertError)throw insertError;
   if(data)setMessages(current=>current.some(message=>message.id===data.id)?current:[...current,data as ChatMessage]);
   setDraft("");
  }catch(e){setError(e instanceof Error?e.message:"Your message could not be sent.");}
  finally{setSending(false);}
 };

 const closeMobileConversation=()=>{
  setSelectedMember(null);setConversationId("");setMessages([]);setError("");
 };

 return <section className={"member-chat-shell"+(selectedMember?" is-open":"")}>
  <aside className="member-chat-sidebar">
   <div className="member-chat-sidebar-head">
    <div><span className="member-chat-kicker">JERICHO BREAKERS</span><h1>Chats</h1></div>
    <span className="member-chat-count">{members.length} {members.length===1?"member":"members"}</span>
   </div>
   <label className="member-chat-search">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
    <input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search members" aria-label="Search members"/>
   </label>
   <div className="member-chat-contacts">
    {visibleMembers.map(member=><button type="button" key={member.id}
     className={"member-chat-contact"+(selectedMember?.id===member.id?" is-selected":"")}
     onClick={()=>void openConversation(member)}>
      <Avatar member={member}/>
      <span className="member-chat-contact-copy"><strong>{member.full_name}</strong><small>{member.voice_part?member.voice_part.charAt(0).toUpperCase()+member.voice_part.slice(1)+" section":"Approved member"}</small></span>
      <span className="member-chat-contact-arrow" aria-hidden="true">›</span>
     </button>)}
    {!visibleMembers.length&&<p className="member-chat-list-empty">{members.length?"No members match that search.":"No other approved members are available yet."}</p>}
   </div>
   <div className="member-chat-sidebar-foot">Private conversations with approved choir members.</div>
  </aside>

  <section className="member-chat-panel" aria-label="Conversation">
   {selectedMember?<>
    <header className="member-chat-thread-head">
     <button type="button" className="member-chat-back" onClick={closeMobileConversation} aria-label="Back to member list">‹</button>
     <Avatar member={selectedMember} size="small"/>
     <div><strong>{selectedMember.full_name}</strong><small>Jericho Breakers member</small></div>
    </header>
    <div className="member-chat-messages" aria-live="polite">
     {loadingMessages&&<p className="member-chat-loading">Opening conversation…</p>}
     {!loadingMessages&&messages.length===0&&<div className="member-chat-first-message"><span>✦</span><strong>Start the conversation</strong><p>Say hello to {selectedMember.full_name.split(" ")[0]}.</p></div>}
     {messages.map(message=><div key={message.id} className={"member-chat-message-row"+(message.sender_id===currentUserId?" own-message":"")}>
      <div className="member-chat-bubble">{message.body||"Message"}</div>
      <time>{clock(message.created_at)}</time>
     </div>)}
     <div ref={bottomRef}/>
    </div>
    {error&&<p className="member-chat-error" role="alert">{error}</p>}
    <form className="member-chat-composer" onSubmit={sendMessage}>
     <input value={draft} onChange={event=>setDraft(event.target.value)} placeholder={"Message "+selectedMember.full_name.split(" ")[0]} aria-label="Write a message" maxLength={4000}/>
     <button type="submit" disabled={!draft.trim()||sending} aria-label="Send message">{sending?"…":<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>}</button>
    </form>
   </>:<div className="member-chat-welcome">
    <span className="member-chat-welcome-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg></span>
    <span className="member-chat-kicker">STAY CONNECTED</span><h2>Your choir conversations</h2>
    <p>Select a member from the list to open a private chat. Every conversation is visible only to its participants.</p>
   </div>}
  </section>
 </section>;
}

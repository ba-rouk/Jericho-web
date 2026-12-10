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
async function copyMessageText(value:string){
 if(navigator.clipboard?.writeText){
  await navigator.clipboard.writeText(value);
  return;
 }
 const field=document.createElement("textarea");
 field.value=value;
 field.setAttribute("readonly","");
 field.style.position="fixed";
 field.style.opacity="0";
 document.body.appendChild(field);
 field.select();
 const copied=document.execCommand("copy");
 field.remove();
 if(!copied)throw new Error("Copy is not available in this browser.");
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
 const [actionMessageId,setActionMessageId]=useState("");
 const [actionFeedback,setActionFeedback]=useState("");
 const [messageActionBusy,setMessageActionBusy]=useState("");
 const bottomRef=useRef<HTMLDivElement|null>(null);
 const pressTimerRef=useRef<ReturnType<typeof setTimeout>|null>(null);

 const visibleMembers=useMemo(()=>members.filter(member=>member.full_name.toLowerCase().includes(search.trim().toLowerCase())),[members,search]);

 const clearPressTimer=()=>{
  if(pressTimerRef.current!==null){
   clearTimeout(pressTimerRef.current);
   pressTimerRef.current=null;
  }
 };
 const startMessagePress=(messageId:string)=>{
  clearPressTimer();
  pressTimerRef.current=setTimeout(()=>{
   setActionMessageId(messageId);
   pressTimerRef.current=null;
  },480);
 };
 useEffect(()=>()=>{if(pressTimerRef.current!==null)clearTimeout(pressTimerRef.current);},[]);
 const copyMessage=async(message:ChatMessage)=>{
  if(!message.body)return;
  try{
   await copyMessageText(message.body);
   setActionMessageId("");
   setActionFeedback("Message copied");
   setError("");
  }catch(e){
   setError(e instanceof Error?e.message:"The message could not be copied.");
  }
 };
 const unsendMessage=async(message:ChatMessage)=>{
  if(message.sender_id!==currentUserId||messageActionBusy)return;
  setMessageActionBusy(message.id);
  setError("");
  try{
   const {data,error:updateError}=await db.from("messages")
    .update({body:null,media_url:null,deleted_at:new Date().toISOString()})
    .eq("id",message.id).eq("sender_id",currentUserId).is("deleted_at",null)
    .select("id").maybeSingle();
   if(updateError)throw updateError;
   if(!data)throw new Error("This message could not be unsent. Refresh the chat and try again.");
   setMessages(current=>current.filter(item=>item.id!==message.id));
   setActionMessageId("");
   setActionFeedback("Message unsent");
  }catch(e){
   setError(e instanceof Error?e.message:"The message could not be unsent.");
  }finally{
   setMessageActionBusy("");
  }
 };

 const openConversation=async(member:MemberContact)=>{
  if(selectedMember?.id===member.id&&conversationId)return;
  setError("");
  setActionMessageId("");
  setActionFeedback("");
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
  setSelectedMember(null);setConversationId("");setMessages([]);setError("");setActionMessageId("");setActionFeedback("");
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
    <div className="member-chat-messages" aria-live="polite"
     onClick={event=>{
      const clickedRow=(event.target as HTMLElement).closest<HTMLElement>(".member-chat-message-row");
      if(clickedRow?.dataset.messageId===actionMessageId)return;
      setActionMessageId("");
     }}>
     {loadingMessages&&<p className="member-chat-loading">Opening conversation…</p>}
     {!loadingMessages&&messages.length===0&&<div className="member-chat-first-message"><span>✦</span><strong>Start the conversation</strong><p>Say hello to {selectedMember.full_name.split(" ")[0]}.</p></div>}
     {messages.map(message=><div key={message.id}
      data-message-id={message.id}
      className={"member-chat-message-row"+(message.sender_id===currentUserId?" own-message":"")}
      onTouchStart={()=>startMessagePress(message.id)}
      onTouchEnd={clearPressTimer}
      onTouchMove={clearPressTimer}
      onTouchCancel={clearPressTimer}
      onContextMenu={event=>{if(window.matchMedia("(max-width:720px)").matches){event.preventDefault();setActionMessageId(message.id);}}}>
      <div className="member-chat-bubble">{message.body||"Message"}</div>
      {message.sender_id===currentUserId&&<div className="member-chat-message-actions" aria-label="Message actions">
       <button type="button" onClick={event=>{event.stopPropagation();void copyMessage(message);}} aria-label="Copy message" title="Copy message">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
       </button>
       <button type="button" onClick={event=>{event.stopPropagation();void unsendMessage(message);}} aria-label="Unsend message" title="Unsend message" disabled={messageActionBusy===message.id}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>
       </button>
      </div>}
      {actionMessageId===message.id&&<div className="member-chat-message-menu" role="group" aria-label="Message options"
       onClick={event=>event.stopPropagation()}
       onTouchStart={event=>event.stopPropagation()}
       onTouchEnd={event=>event.stopPropagation()}>
       <button type="button" onClick={()=>void copyMessage(message)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
        <span>Copy</span>
       </button>
       {message.sender_id===currentUserId&&<button type="button" className="is-destructive" onClick={()=>void unsendMessage(message)} disabled={messageActionBusy===message.id}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>
        <span>{messageActionBusy===message.id?"Unsending…":"Unsend"}</span>
       </button>}
      </div>}
      <time>{clock(message.created_at)}</time>
     </div>)}
     <div ref={bottomRef}/>
    </div>
    {actionFeedback&&<p className="member-chat-action-feedback" role="status">{actionFeedback}</p>}
    {error&&<p className="member-chat-error" role="alert">{error}</p>}
    <form className="member-chat-composer" onSubmit={sendMessage}>
     <input value={draft} onChange={event=>setDraft(event.target.value)} placeholder={"Message "+selectedMember.full_name.split(" ")[0]} aria-label="Write a message" maxLength={4000}/>
     <button type="submit" disabled={!draft.trim()||sending} aria-label="Send message">{sending?"…":<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>}</button>
    </form>
   </>:<div className="member-chat-welcome">
    <span className="member-chat-welcome-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg></span>
    <span className="member-chat-kicker">STAY CONNECTED</span><h2>Your choir conversations</h2>
    <p>Select a member from the list to open a private chat. Every conversation is visible only to its participants.</p>
   </div>}
  </section>
 </section>;
}

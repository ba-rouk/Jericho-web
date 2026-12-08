"use client";

import Link from "next/link";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";

type Contact={id:string;full_name:string|null;email:string|null;avatar_url:string|null;voice_part?:string};
type ChatMessage={id:string;body:string|null;created_at:string;sender_id:string;message_type:string};
type InboxRow={key:string;kind:"person"|"group"|"support";name:string;email?:string|null;avatar?:string|null;conversationId?:string;preview:string;timestamp?:string;voicePart?:string;unreadCount?:number};

function initials(value:string){return value.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"JB";}
function relativeTime(value?:string){if(!value)return "";const ms=Date.now()-new Date(value).getTime();const mins=Math.max(0,Math.floor(ms/60000));if(mins<1)return "now";if(mins<60)return `${mins}m`;const hours=Math.floor(mins/60);if(hours<24)return `${hours}h`;const days=Math.floor(hours/24);return `${days}d`;}

export default function MemberMessages({viewerId,viewerName,isVisitor,contacts,canReplyToVisitors=false,backHref="/member/dashboard"}:{
 viewerId:string;viewerName:string;isVisitor:boolean;contacts:Contact[];canReplyToVisitors?:boolean;backHref?:string;
}){
 const supabase=useMemo(()=>createClient(),[]);
 const [rows,setRows]=useState<InboxRow[]>([]);
 const [search,setSearch]=useState("");
 const [selected,setSelected]=useState<InboxRow|null>(null);
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [draft,setDraft]=useState("");
 const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");

 const loadThread=useCallback(async(row:InboxRow)=>{
  setSelected(row);setError("");
  let conversationId=row.conversationId;
  if(!conversationId&&row.kind==="person"){
   const {data,error:rpcError}=await supabase.rpc("get_or_create_direct_conversation",{p_other_user:row.key});
   if(rpcError){setError(rpcError.message);return;}
   conversationId=data as string;
   setRows(current=>current.map(item=>item.key===row.key?{...item,conversationId}:item));
  }
  if(!conversationId)return;
  const {data,error:messageError}=await supabase.from("messages").select("id,body,created_at,sender_id,message_type").eq("conversation_id",conversationId).is("deleted_at",null).order("created_at",{ascending:true}).limit(150);
  if(messageError){setError(messageError.message);return;}
  setMessages((data??[]) as ChatMessage[]);
  await supabase.from("conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",conversationId).eq("user_id",viewerId);
 },[supabase,viewerId]);

 useEffect(()=>{
  let active=true;
  const init=async()=>{
   setLoading(true);setError("");
   if(isVisitor){
    const {data,error:rpcError}=await supabase.rpc("get_or_create_choir_support_conversation");
    if(rpcError){if(active)setError(rpcError.message);setLoading(false);return;}
    const conversationId=data as string;
    const {data:last}=await supabase.from("messages").select("body,created_at").eq("conversation_id",conversationId).is("deleted_at",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(active)setRows([{key:"official-support",kind:"support",name:"Jericho Breakers",avatar:"/brand/jericho-crest.svg",conversationId,preview:last?.body||"Official Choir Support · Tap to message us",timestamp:last?.created_at}]);
   }else{
    await supabase.rpc("ensure_member_chat_channels");
    const {data:memberships}=await supabase.from("conversation_members").select("conversation_id,member_role,last_read_at,conversations(id,title,conversation_type,updated_at,created_by)").eq("user_id",viewerId);
    const membershipRows=(memberships??[]).map((item:any)=>({...item,conversations:Array.isArray(item.conversations)?item.conversations[0]??null:item.conversations})) as unknown as Array<{conversation_id:string;member_role:string;last_read_at:string|null;conversations:{id:string;title:string|null;conversation_type:string;updated_at:string;created_by:string}|null}>;
    const ids=membershipRows.map(m=>m.conversation_id);
    const {data:latest}=ids.length?await supabase.from("messages").select("conversation_id,body,created_at,sender_id").in("conversation_id",ids).is("deleted_at",null).order("created_at",{ascending:false}).limit(250):{data:[]};
    const latestById=new Map<string,{body:string|null;created_at:string}>();
    for(const msg of latest??[])if(!latestById.has(msg.conversation_id))latestById.set(msg.conversation_id,{body:msg.body,created_at:msg.created_at});
    const directIds=membershipRows.filter(m=>m.conversations?.conversation_type==="direct").map(m=>m.conversation_id);
    const {data:participants}=directIds.length?await supabase.from("conversation_members").select("conversation_id,user_id").in("conversation_id",directIds).neq("user_id",viewerId):{data:[]};
    const otherByConversation=new Map((participants??[]).map(p=>[p.conversation_id,p.user_id]));
    const {data:voiceParts}=contacts.length?await supabase.rpc("get_member_voice_parts",{p_user_ids:contacts.map(contact=>contact.id)}):{data:[]};
    const voiceRows=(voiceParts??[]) as Array<{user_id:string;voice_part:string}>;
    const voiceById=new Map<string,string>(voiceRows.map(part=>[part.user_id,part.voice_part]));
    const unreadFor=(conversationId:string|undefined,lastReadAt:string|null)=>conversationId?(latest??[]).filter(message=>message.conversation_id===conversationId&&message.sender_id!==viewerId&&(!lastReadAt||message.created_at>lastReadAt)).length:0;
    const contactRows:InboxRow[]=contacts.map(contact=>{
      const conversation=directIds.find(id=>otherByConversation.get(id)===contact.id);
      const last=conversation?latestById.get(conversation):undefined;
      const membership=membershipRows.find(item=>item.conversation_id===conversation);
      const unreadCount=unreadFor(conversation,membership?.last_read_at??null);
      return {key:contact.id,kind:"person",name:contact.full_name||contact.email||"Choir member",email:contact.email,avatar:contact.avatar_url,voicePart:voiceById.get(contact.id)||undefined,conversationId:conversation,preview:unreadCount?unreadCount+" new messages":last?(latest??[]).find(message=>message.conversation_id===conversation)?.sender_id===viewerId?"Sent a message":last.body||"Message":"Start a conversation",timestamp:last?.created_at,unreadCount};
    });
    const supportMemberships=canReplyToVisitors?membershipRows.filter(m=>m.conversations?.conversation_type==="committee"):[]; 
    const supportOwnerIds=[...new Set(supportMemberships.map(m=>m.conversations?.created_by).filter(Boolean))] as string[];
    const {data:supportOwners}=supportOwnerIds.length?await supabase.from("profiles").select("id,full_name,email,avatar_url").in("id",supportOwnerIds):{data:[]};
    const ownerById=new Map((supportOwners??[]).map(owner=>[owner.id,owner]));
    const groupRows:InboxRow[]=membershipRows.filter(m=>m.conversations?.conversation_type==="group").map(m=>{
      const last=latestById.get(m.conversation_id);
      const unreadCount=unreadFor(m.conversation_id,m.last_read_at);
      const lastMessage=(latest??[]).find(message=>message.conversation_id===m.conversation_id);
      return {key:m.conversation_id,kind:"group",name:m.conversations?.title||"Choir channel",conversationId:m.conversation_id,preview:unreadCount?unreadCount+" new messages":lastMessage?(lastMessage.sender_id===viewerId?"Sent a message":lastMessage.body||"Message"):"No messages yet",timestamp:last?.created_at,unreadCount};
    });
    const supportRows:InboxRow[]=supportMemberships.map(m=>{
      const last=latestById.get(m.conversation_id);
      const owner=ownerById.get(m.conversations?.created_by);
      const unreadCount=unreadFor(m.conversation_id,m.last_read_at);
      const lastMessage=(latest??[]).find(message=>message.conversation_id===m.conversation_id);
      return {key:m.conversation_id,kind:"group",name:owner?.full_name||owner?.email||"Visitor support request",email:owner?.email,avatar:owner?.avatar_url,conversationId:m.conversation_id,preview:unreadCount?unreadCount+" new messages":lastMessage?(lastMessage.sender_id===viewerId?"Sent a message":lastMessage.body||"Message"):"New visitor support conversation",timestamp:last?.created_at,unreadCount};
    });
    if(active)setRows([...supportRows,...groupRows,...contactRows]);
   }
   if(active)setLoading(false);
  };
  void init();
  return()=>{active=false;};
 },[contacts,isVisitor,canReplyToVisitors,supabase,viewerId]);

 const filtered=useMemo(()=>rows.filter(row=>`${row.name} ${row.email??""} ${row.voicePart??""}`.toLowerCase().includes(search.toLowerCase())),[rows,search]);

 const sendMessage=async(e:FormEvent)=>{
  e.preventDefault();if(!selected||!draft.trim()||sending)return;
  setSending(true);setError("");
  let conversationId=selected.conversationId;
  if(!conversationId&&selected.kind==="person"){
   const {data,error:rpcError}=await supabase.rpc("get_or_create_direct_conversation",{p_other_user:selected.key});
   if(rpcError){setError(rpcError.message);setSending(false);return;}
   conversationId=data as string;
  }
  if(!conversationId){setSending(false);return;}
  const body=draft.trim();
  const {data,error:insertError}=await supabase.from("messages").insert({conversation_id:conversationId,sender_id:viewerId,message_type:"text",body}).select("id,body,created_at,sender_id,message_type").single();
  if(insertError){setError(insertError.message);setSending(false);return;}
  setMessages(current=>[...current,data as ChatMessage]);setDraft("");
  await supabase.from("conversations").update({updated_at:new Date().toISOString()}).eq("id",conversationId);
  setRows(current=>current.map(row=>row.key===selected.key?{...row,conversationId,preview:body,timestamp:data.created_at}:row));
  setSending(false);
 };

 return <main className="member-messages-page">
  <header className="member-messages-header">
   <Link href={backHref} className="member-messages-back" aria-label="Back to member dashboard">←</Link>
   <div><strong>{viewerName}</strong><small>{isVisitor?"Choir support":"Messages"}</small></div>
  </header>
  {selected?<>
   <section className="member-chat-thread">
    <div className="member-chat-thread-head"><button type="button" onClick={()=>{setSelected(null);setMessages([]);setError("");}}>←</button><div className="member-chat-avatar">{selected.kind==="support"?<img src="/brand/jericho-crest.svg" alt="Jericho Breakers"/>:selected.avatar?<img src={selected.avatar} alt=""/>:initials(selected.name)}</div><div><strong>{selected.name}{selected.kind==="support"&&<span className="member-verified" aria-label="Official account">✓</span>}</strong><small>{selected.kind==="support"?"Official Choir Support":selected.kind==="group"?(canReplyToVisitors&&selected.email?"Visitor support inbox":"Choir channel"):"Direct message"}</small></div></div>
    <div className="member-chat-messages">{messages.length?messages.map(message=><div key={message.id} className={message.sender_id===viewerId?"member-chat-bubble mine":"member-chat-bubble"}><p>{message.body||"Attachment"}</p><time>{relativeTime(message.created_at)}</time></div>):<p className="member-chat-empty">Start the conversation with a message.</p>}</div>
    {error&&<p className="member-chat-error">{error}</p>}
    <form className="member-chat-composer" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message..." aria-label="Write a message"/><button type="submit" disabled={!draft.trim()||sending}>{sending?"Sending…":"Send"}</button></form>
   </section>
  </>:<>
   <div className="member-messages-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search singers or chats..." aria-label="Search singers or chats"/></div>
   <section className="member-inbox-list"><div className="member-inbox-title">Messages</div>
    {loading?<p className="member-inbox-state">Loading messages…</p>:filtered.length?filtered.map(row=><button type="button" className={row.unreadCount?"member-inbox-row has-unread":"member-inbox-row"} key={row.key} onClick={()=>void loadThread(row)}>
      <span className="member-chat-avatar">{row.avatar?<img src={row.avatar} alt=""/>:initials(row.name)}</span>
      <span className="member-inbox-copy"><strong>{row.name}{row.kind==="support"&&<span className="member-verified" aria-label="Official account">✓</span>}</strong><small>{row.kind==="support"?"Official Choir Support · Tap to message us":row.kind==="group"?"Choir channel":row.email||"Approved choir member"}</small><span>{row.preview}</span></span>
      <time>{relativeTime(row.timestamp)}</time>
    </button>):<p className="member-inbox-state">{search?"No singers or chats match your search.":"No conversations yet."}</p>}
   </section>
   {error&&<p className="member-chat-error">{error}</p>}
  </>}
 </main>;
}

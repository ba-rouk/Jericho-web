"use client";

function decodeApplicationServerKey(value:string):Uint8Array{
 const padded=(value+"=".repeat((4-value.length%4)%4)).replace(/-/g,"+").replace(/_/g,"/");
 const raw=typeof window!=="undefined"?window.atob(padded):"";
 return Uint8Array.from(raw,char=>char.charCodeAt(0));
}

export async function enableManagerBrowserAlerts(db:any,userId:string):Promise<{pushReady:boolean}>{
 if(!("Notification" in window))throw new Error("This browser does not support notifications.");
 const permission=Notification.permission==="granted"? "granted":await Notification.requestPermission();
 if(permission!=="granted")throw new Error("Allow notifications in your browser to enable website alerts.");
 let pushReady=false;
 const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
 if(publicKey&&"serviceWorker" in navigator&&"PushManager" in window){
  const registration=await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeApplicationServerKey(publicKey) as BufferSource});
  const value=subscription.toJSON();
  if(!value.endpoint||!value.keys?.p256dh||!value.keys?.auth)throw new Error("The browser returned an incomplete push subscription.");
  const {error}=await db.from("push_subscriptions").upsert({user_id:userId,endpoint:value.endpoint,p256dh:value.keys.p256dh,auth_secret:value.keys.auth,user_agent:navigator.userAgent,updated_at:new Date().toISOString()},{onConflict:"endpoint"});
  if(error)throw error;
  pushReady=true;
 }
 const {error:profileError}=await db.from("profiles").update({alerts_enabled:true,updated_at:new Date().toISOString()}).eq("id",userId);
 if(profileError)throw profileError;
 return {pushReady};
}

export async function disableManagerBrowserAlerts(db:any,userId:string):Promise<void>{
 if("serviceWorker" in navigator){
  const registration=await navigator.serviceWorker.getRegistration();
  const subscription=await registration?.pushManager.getSubscription();
  if(subscription){
   const endpoint=subscription.endpoint;
   await subscription.unsubscribe();
   const {error}=await db.from("push_subscriptions").delete().eq("user_id",userId).eq("endpoint",endpoint);
   if(error)throw error;
  }
 }
 const {error}=await db.from("profiles").update({alerts_enabled:false,updated_at:new Date().toISOString()}).eq("id",userId);
 if(error)throw error;
}

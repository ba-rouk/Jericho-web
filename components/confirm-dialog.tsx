"use client";
import {useCallback,useState} from "react";

type DialogState={title:string;message:string;confirmLabel:string;destructive:boolean;resolve:(accepted:boolean)=>void}|null;
export function useConfirmDialog(){
 const [dialog,setDialog]=useState<DialogState>(null);
 const confirm=useCallback((message:string,options:{title?:string;confirmLabel?:string;destructive?:boolean}={})=>new Promise<boolean>(resolve=>{
  setDialog({title:options.title||"Please confirm",message,confirmLabel:options.confirmLabel||"Continue",destructive:options.destructive??true,resolve});
 }),[]);
 const onResolve=useCallback((accepted:boolean)=>{setDialog(current=>{current?.resolve(accepted);return null;});},[]);
 return {dialog,confirm,onResolve};
}
export default function ConfirmDialog({dialog,onResolve,theme="member"}:{dialog:DialogState;onResolve:(accepted:boolean)=>void;theme?:"member"|"public"}){
 if(!dialog)return null;
 return <div className={["confirm-dialog-backdrop",theme==="public"?"confirm-dialog-public":"confirm-dialog-member"].join(" ")} role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onResolve(false);}}>
  <section className="confirm-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-message">
   <span className="confirm-dialog-mark" aria-hidden="true">{dialog.destructive?"!":"?"}</span>
   <h2 id="confirm-dialog-title">{dialog.title}</h2>
   <p id="confirm-dialog-message">{dialog.message}</p>
   <div className="confirm-dialog-actions"><button type="button" className="confirm-dialog-cancel" onClick={()=>onResolve(false)}>Cancel</button><button type="button" className={dialog.destructive?"confirm-dialog-accept is-destructive":"confirm-dialog-accept"} onClick={()=>onResolve(true)}>{dialog.confirmLabel}</button></div>
  </section>
 </div>;
}

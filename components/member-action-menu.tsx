"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";

export type MemberAction = {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

export default function MemberActionMenu({items,label="Open actions"}:{items:MemberAction[];label?:string}) {
  const triggerRef=useRef<HTMLButtonElement>(null);
  const popoverRef=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState<{top:number;right:number}>({top:0,right:12});

  useEffect(()=>{
    if(!open)return;
    const place=()=>{
      const rect=triggerRef.current?.getBoundingClientRect();
      if(!rect)return;
      const height=Math.min(items.length*40+12,280);
      const below=rect.bottom+6;
      const top=below+height>window.innerHeight-12?Math.max(12,rect.top-height-6):below;
      setPosition({top,right:Math.max(12,window.innerWidth-rect.right)});
    };
    const closeOutside=(event:PointerEvent)=>{
      const target=event.target as Node;
      if(!triggerRef.current?.contains(target)&&!popoverRef.current?.contains(target))setOpen(false);
    };
    const closeEscape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
    place();
    window.addEventListener("resize",place);
    window.addEventListener("scroll",place,true);
    document.addEventListener("pointerdown",closeOutside);
    document.addEventListener("keydown",closeEscape);
    return ()=>{
      window.removeEventListener("resize",place);
      window.removeEventListener("scroll",place,true);
      document.removeEventListener("pointerdown",closeOutside);
      document.removeEventListener("keydown",closeEscape);
    };
  },[open,items.length]);

  return <>
    <button ref={triggerRef} type="button" className="member-action-menu-trigger" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(value=>!value)}>⋮</button>
    {open&&typeof document!=="undefined"&&createPortal(
      <div ref={popoverRef} className="member-action-menu-popover member-action-menu-portal" role="menu" style={{position:"fixed",top:position.top,right:position.right}}>
        {items.map((item,index)=><button key={item.label+index} type="button" role="menuitem" disabled={item.disabled} className={item.destructive?"is-destructive":""} onClick={()=>{setOpen(false);item.onSelect();}}>{item.label}</button>)}
      </div>,document.body
    )}
  </>;
}

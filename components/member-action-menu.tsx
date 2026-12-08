"use client";
import type {ReactNode} from "react";

export type MemberAction = {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

export default function MemberActionMenu({items, label="Open actions"}:{items:MemberAction[];label?:string}) {
  return <details className="member-action-menu">
    <summary aria-label={label} title={label}>⋮</summary>
    <div className="member-action-menu-popover" role="menu">
      {items.map((item,index)=><button
        key={item.label+index}
        type="button"
        role="menuitem"
        disabled={item.disabled}
        className={item.destructive?"is-destructive":""}
        onClick={(event)=>{item.onSelect();const details=event.currentTarget.closest("details");details?.removeAttribute("open");}}
      >{item.label}</button>)}
    </div>
  </details>;
}

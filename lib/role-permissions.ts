export type WorkspaceSection =
  | "overview" | "applications" | "members" | "songs" | "schedule"
  | "attendance" | "announcements" | "gallery" | "finance" | "events"
  | "rules" | "profile" | "settings" | "notifications";

export type WorkspaceNavItem = {
  href: string; label: string; icon: string; group: string; section: WorkspaceSection;
};

const R = {
  chair: "manager", vice: "vice_chairperson", secretary: "secretary",
  director: "music_director", publicity: "publicity_media", events: "events_logistics",
  discipline: "discipline_welfare", spiritual: "chaplain", treasurer: "treasurer", accountant: "accountant", committee: "committee",
  singer: "singer", soprano: "soprano_leader", alto: "alto_leader",
  tenor: "tenor_leader", bass: "bass_leader", visitor: "visitor",
};
const leaders = [R.soprano, R.alto, R.tenor, R.bass];
const chairVice = [R.chair, R.vice];
const all = Object.values(R);
export const WORKSPACE_NAV_GROUPS = [
  "MUSIC & ATTENDANCE",
  "COMMUNICATION & CONTENT",
  "OVERVIEW & MEMBERSHIP",
  "FINANCE & OPERATIONS",
  "ACCOUNT",
] as const;
const definitions: Array<Omit<WorkspaceNavItem, "href">> = [
  {section:"overview",group:"OVERVIEW & MEMBERSHIP",label:"Overview",icon:"overview"},
  {section:"applications",group:"OVERVIEW & MEMBERSHIP",label:"Pending applications",icon:"applications"},
  {section:"members",group:"OVERVIEW & MEMBERSHIP",label:"Members & roles",icon:"members"},
  {section:"songs",group:"MUSIC & ATTENDANCE",label:"Songs & repertoire",icon:"songs"},
  {section:"schedule",group:"MUSIC & ATTENDANCE",label:"Rehearsal schedule",icon:"schedule"},
  {section:"attendance",group:"MUSIC & ATTENDANCE",label:"Attendance",icon:"attendance"},
  {section:"announcements",group:"COMMUNICATION & CONTENT",label:"Announcements",icon:"updates"},
  {section:"gallery",group:"COMMUNICATION & CONTENT",label:"Gallery",icon:"gallery"},
  {section:"finance",group:"FINANCE & OPERATIONS",label:"Contributions & finance",icon:"finance"},
  {section:"events",group:"FINANCE & OPERATIONS",label:"Events & logistics",icon:"events"},
  {section:"rules",group:"FINANCE & OPERATIONS",label:"Choir rules",icon:"rules"},
  {section:"profile",group:"ACCOUNT",label:"My profile",icon:"profile"},
  {section:"settings",group:"ACCOUNT",label:"Account settings",icon:"profile"},
  {section:"notifications",group:"ACCOUNT",label:"Notifications",icon:"updates"},
];
const access: Record<WorkspaceSection,string[]> = {
  overview: all.filter(x=>x!==R.visitor),
  applications: chairVice,
  members: [...chairVice,R.secretary,R.spiritual],
  songs: [...chairVice,R.director,...leaders,R.singer,R.spiritual],
  schedule: [...chairVice,R.director,...leaders,R.singer,R.spiritual],
  attendance: [R.secretary,R.director,R.discipline,...leaders],
  announcements: [...chairVice,R.secretary,R.director,R.publicity,R.events,R.spiritual,R.treasurer,R.singer],
  gallery: all,
  finance: [...chairVice,R.treasurer],
  events: all,
  rules: all,
  profile: all, settings: all, notifications: all,
};
const hrefs: Record<WorkspaceSection,string> = {
  overview:"/member/overview", applications:"/member/applications", members:"/member/members",
  songs:"/member/songs", schedule:"/member/schedule", attendance:"/member/attendance",
  announcements:"/member/announcements", gallery:"/member/gallery", finance:"/member/finance",
  events:"/member/events", rules:"/member/rules", profile:"/member/profile", settings:"/member/settings", notifications:"/member/notifications",
};
export function isManagerAccount(email?: string | null) {
  return email?.trim().toLowerCase() === "jerichobreakersrw@gmail.com";
}
export function canAccessWorkspaceSection(section: string, roleNames: string[], status?: string | null): section is WorkspaceSection {
  if (!definitions.some(x=>x.section===section)) return false;
  const roles = new Set(roleNames.map(x=>x.toLowerCase()));
  if (status==="pending") return section==="profile" || section==="settings";
  if (status==="visitor") return ["profile","settings","gallery","events","rules","notifications"].includes(section);
  if (status!=="active") return false;
  // Every approved member has a landing page in the Overview & Membership group,
  // even before a choir role has been assigned.
  if (section==="overview") return true;
  if (section==="songs") return true;
  return access[section as WorkspaceSection].some(x=>roles.has(x));
}
export function canWriteWorkspaceSection(section: string, roles: string[]) {
  const r=new Set(roles);
  if(section==="applications") return r.has(R.chair)||r.has(R.vice);
  if(section==="members") return [R.chair,R.vice,R.secretary,R.spiritual].some(x=>r.has(x));
  if(section==="songs"||section==="schedule") return r.has(R.director);
  if(section==="attendance") return [R.secretary,R.director,R.discipline,...leaders].some(x=>r.has(x));
  if(section==="announcements") return [R.chair,R.vice,R.secretary,R.director,R.publicity,R.events,R.spiritual].some(x=>r.has(x)) || (r.has(R.treasurer));
  if(section==="gallery") return [R.chair,R.vice,R.publicity].some(x=>r.has(x));
  if(section==="finance") return r.has(R.chair)||r.has(R.vice)||r.has(R.treasurer);
  if(section==="events") return r.has(R.chair)||r.has(R.vice)||r.has(R.events);
  if(section==="rules") return r.has(R.chair)||r.has(R.vice)||r.has(R.secretary);
  return false;
}
export function getWorkspaceNavigation(roleNames: string[], basePath: "/manager" | "/member", status?: string | null): WorkspaceNavItem[] {
  if(basePath==="/manager") return [];
  const roles = new Set(roleNames.map(x=>x.toLowerCase()));
  return definitions.filter(item=>item.section!=="notifications"&&canAccessWorkspaceSection(item.section,[...roles],status))
    .map(item=>({...item,href:hrefs[item.section]}));
}
export function isChairOrVice(roleNames: string[]) { return roleNames.some(x=>chairVice.includes(x)); }
export function getWorkspaceSectionTitle(section: string) {
  return definitions.find(x=>x.section===section)?.label ?? "Workspace";
}
export function getWorkspaceSectionNotice(section: string, roles: string[]) {
  if(section==="gallery"&&!canWriteWorkspaceSection(section,roles)) return "View-only gallery access.";
  if(section==="events"&&!canWriteWorkspaceSection(section,roles)) return "View published choir events and logistics.";
  if(section==="rules"&&!canWriteWorkspaceSection(section,roles)) return "View and download the current choir rules.";
  if(section==="attendance"&&leaders.some(x=>roles.includes(x))) return "Attendance is limited to your own voice section.";
  if(section==="announcements"&&roles.includes(R.treasurer)&&!roles.some(x=>[R.chair,R.vice,R.secretary,R.director,R.publicity,R.events,R.spiritual].includes(x))) return "You can publish payment notices only.";
  if(section==="notifications") return "Review application, event, and choir updates sent to your account.";
  return "Access and editing controls are determined by your assigned choir role.";
}

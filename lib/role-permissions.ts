export type WorkspaceSection =
  | "overview" | "applications" | "members" | "songs" | "schedule"
  | "attendance" | "announcements" | "chat" | "gallery" | "landing"
  | "finance" | "my-contributions" | "events" | "rules" | "minutes"
  | "welfare" | "profile";

export type WorkspaceNavItem = {
  href: string;
  label: string;
  icon: string;
  group: string;
  section: WorkspaceSection;
};

const ROLE = {
  chair: "manager",
  vice: "vice_chairperson",
  secretary: "secretary",
  music: "music_director",
  publicity: "publicity_media",
  events: "events_logistics",
  welfare: "discipline_welfare",
  chaplain: "chaplain",
  treasurer: "treasurer",
  accountant: "accountant",
  singer: "singer",
  committee: "committee",
  soprano: "soprano_leader",
  alto: "alto_leader",
  tenor: "tenor_leader",
  bass: "bass_leader",
  visitor: "visitor",
} as const;

const LEADERS = [ROLE.soprano, ROLE.alto, ROLE.tenor, ROLE.bass];
const CHAIR = [ROLE.chair];
const CHAIR_AND_VICE = [ROLE.chair, ROLE.vice];
const ALL_LOGGED_IN = Object.values(ROLE);
const ACTIVE_CHAT = ALL_LOGGED_IN.filter((role) => role !== ROLE.visitor);

const SECTION_ROLES: Record<WorkspaceSection, string[]> = {
  overview: ALL_LOGGED_IN,
  applications: CHAIR_AND_VICE,
  members: [...CHAIR_AND_VICE, ROLE.secretary, ROLE.chaplain],
  songs: [...CHAIR_AND_VICE, ROLE.music, ...LEADERS, ROLE.singer, ROLE.chaplain],
  schedule: [...CHAIR_AND_VICE, ROLE.music, ...LEADERS, ROLE.singer, ROLE.chaplain],
  attendance: [ROLE.secretary, ROLE.music, ROLE.welfare, ...LEADERS],
  announcements: [
    ...CHAIR_AND_VICE, ROLE.secretary, ROLE.music, ROLE.publicity,
    ROLE.events, ROLE.chaplain, ROLE.treasurer, ROLE.accountant, ROLE.singer,
  ],
  chat: ALL_LOGGED_IN,
  gallery: ALL_LOGGED_IN,
  landing: [...CHAIR_AND_VICE, ROLE.publicity],
  finance: [...CHAIR_AND_VICE, ROLE.treasurer, ROLE.accountant],
  "my-contributions": [ROLE.singer],
  events: ALL_LOGGED_IN,
  rules: [...CHAIR_AND_VICE, ROLE.secretary, ROLE.chaplain, ROLE.singer, ROLE.visitor],
  minutes: [...CHAIR_AND_VICE, ROLE.secretary, ROLE.chaplain],
  welfare: [...CHAIR_AND_VICE, ROLE.welfare, ROLE.chaplain],
  profile: ALL_LOGGED_IN,
};

const DEFINITIONS: Array<Omit<WorkspaceNavItem, "href">> = [
  { section: "overview", group: "MAIN & OVERVIEW", label: "Overview", icon: "overview" },
  { section: "applications", group: "MAIN & OVERVIEW", label: "Pending applications", icon: "applications" },
  { section: "members", group: "MAIN & OVERVIEW", label: "Members & roles", icon: "members" },
  { section: "songs", group: "MUSIC & ATTENDANCE", label: "Songs & repertoire", icon: "songs" },
  { section: "schedule", group: "MUSIC & ATTENDANCE", label: "Rehearsal schedule", icon: "schedule" },
  { section: "attendance", group: "MUSIC & ATTENDANCE", label: "Attendance", icon: "attendance" },
  { section: "announcements", group: "COMMUNICATION & CONTENT", label: "Announcements", icon: "updates" },
  { section: "chat", group: "COMMUNICATION & CONTENT", label: "Section & member chat", icon: "chat" },
  { section: "gallery", group: "COMMUNICATION & CONTENT", label: "Gallery", icon: "gallery" },
  { section: "landing", group: "COMMUNICATION & CONTENT", label: "Landing page editor", icon: "landing" },
  { section: "finance", group: "FINANCE & OPERATIONS", label: "Contributions & finance", icon: "finance" },
  { section: "my-contributions", group: "FINANCE & OPERATIONS", label: "My contributions", icon: "finance" },
  { section: "events", group: "FINANCE & OPERATIONS", label: "Events & logistics", icon: "events" },
  { section: "rules", group: "FINANCE & OPERATIONS", label: "Choir rules", icon: "rules" },
  { section: "minutes", group: "FINANCE & OPERATIONS", label: "Meeting minutes", icon: "minutes" },
  { section: "welfare", group: "FINANCE & OPERATIONS", label: "Discipline & welfare", icon: "welfare" },
  { section: "profile", group: "ACCOUNT", label: "Profile settings", icon: "profile" },
];

export function isManagerAccount(email?: string | null) {
  return email?.trim().toLowerCase() === "jerichobreakersrw@gmail.com";
}

export function canAccessWorkspaceSection(
  section: string,
  roleNames: string[],
  memberStatus?: string | null,
): section is WorkspaceSection {
  if (!DEFINITIONS.some((item) => item.section === section)) return false;
  const roles = new Set(roleNames.map((role) => role.toLowerCase()).filter((role) => role && role !== "unassigned"));
  // Managers have full workspace access across every member-dashboard section.
  if (roles.has(ROLE.chair)) return true;
  // Pending/unassigned accounts only receive account settings. Visitor access
  // is limited to profile settings and the official choir inquiry conversation.
  if (memberStatus === "pending" || roles.size === 0) return section === "profile";
  if (memberStatus === "visitor") return section === "profile" || section === "chat";
  if (memberStatus !== "active") return false;
  return SECTION_ROLES[section as WorkspaceSection].some((role) => roles.has(role));
}

export function getWorkspaceNavigation(roleNames: string[], basePath: "/manager" | "/member", memberStatus?: string | null): WorkspaceNavItem[] {
  const roles = new Set(roleNames.map((role) => role.toLowerCase()).filter((role) => role && role !== "unassigned"));
  if (basePath === "/member" && roles.has(ROLE.chair)) {
    return DEFINITIONS.map((item) => ({
      ...item,
      href: item.section === "overview" ? "/member/dashboard" : `/member/${({ applications: "applications", members: "members", songs: "songs", schedule: "schedule", attendance: "attendance", announcements: "updates", chat: "chat", gallery: "gallery", landing: "landing", finance: "contributions", "my-contributions": "my-contributions", events: "events", rules: "rules", minutes: "minutes", welfare: "welfare", profile: "settings" } as Record<WorkspaceSection,string>)[item.section]}`,
    }));
  }
  if (basePath === "/member" && (memberStatus === "pending" || memberStatus === "visitor" || roles.size === 0)) {
    const basicSections: WorkspaceSection[] = memberStatus === "visitor" ? ["profile", "chat"] : ["profile"];
    return DEFINITIONS.filter((item) => basicSections.includes(item.section)).map((item) => ({
      ...item,
      href: item.section === "profile" ? "/member/settings" : "/member/chat",
    }));
  }
  const isLeader = LEADERS.some((role) => roles.has(role));
  const isSinger = roles.has(ROLE.singer);
  const isTreasurerOnly = (roles.has(ROLE.treasurer) || roles.has(ROLE.accountant))
    && ![ROLE.chair, ROLE.vice, ROLE.secretary, ROLE.music, ROLE.publicity, ROLE.events, ROLE.chaplain].some((role) => roles.has(role));
  const isVisitor = roles.has(ROLE.visitor);
  const isSingerOnly = isSinger && ![ROLE.chair, ROLE.vice, ROLE.secretary, ROLE.music, ROLE.publicity, ROLE.events, ROLE.welfare, ROLE.chaplain, ROLE.treasurer, ROLE.accountant, ROLE.committee, ...LEADERS].some((role) => roles.has(role));
  const hiddenForSinger: WorkspaceSection[] = ["overview", "applications", "members", "attendance", "landing", "finance", "minutes", "welfare"];
  const visible = (roles.has(ROLE.chair) ? DEFINITIONS : DEFINITIONS.filter((item) => SECTION_ROLES[item.section].some((role) => roles.has(role))))
    .filter((item) => !(isSingerOnly && hiddenForSinger.includes(item.section)))
    .filter((item) => !(isVisitor && ["overview", "applications", "members", "attendance", "landing", "finance", "my-contributions", "minutes", "welfare", "songs", "schedule", "announcements"].includes(item.section)));
  return visible.map((item) => {
      let label = item.label;
      if (item.section === "members") {
        if (roles.has(ROLE.secretary) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice)) label = "Member directory";
        if (roles.has(ROLE.chaplain) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice) && !roles.has(ROLE.secretary)) label = "Member directory";
      }
      if (item.section === "attendance" && isLeader) label = "My section attendance";
      if (item.section === "announcements" && isTreasurerOnly) label = "Payment announcements";
      if (item.section === "chat" && isLeader) label = "Section chat";
      if (item.section === "finance" && isSinger && !roles.has(ROLE.treasurer) && !roles.has(ROLE.accountant) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice)) label = "My contributions";
      if (item.section === "events" && ![ROLE.chair, ROLE.vice, ROLE.events].some((role) => roles.has(role))) label = "Events";
      if (item.section === "gallery" && ![ROLE.chair, ROLE.vice, ROLE.publicity].some((role) => roles.has(role))) label = "Gallery";
      if (item.section === "songs" && !roles.has(ROLE.music)) label = "Songs & repertoire";
      if (item.section === "schedule" && !roles.has(ROLE.music)) label = "Rehearsal schedule";
      if (item.section === "rules" && ![ROLE.chair, ROLE.vice, ROLE.secretary].some((role) => roles.has(role))) label = "Choir rules";
      if (item.section === "minutes" && ![ROLE.chair, ROLE.vice, ROLE.secretary].some((role) => roles.has(role))) label = "Meeting minutes";
      if (item.section === "welfare" && ![ROLE.chair, ROLE.vice, ROLE.welfare].some((role) => roles.has(role))) label = "Discipline & welfare";
      return {
        ...item,
        label,
        href: basePath === "/member" ? (item.section === "overview" ? "/member/dashboard" : `/member/${({ applications: "applications", members: "members", songs: "songs", schedule: "events", attendance: "attendance", announcements: "updates", chat: "chat", gallery: "gallery", landing: "updates", finance: "contributions", "my-contributions": "contributions", events: "events", rules: "rules", minutes: "rules", welfare: "welfare", profile: "settings" } as Record<WorkspaceSection,string>)[item.section]}`) : (item.section === "overview" ? basePath : `${basePath}?section=${item.section}`),
      };
    });
}

export function isChairOrVice(roleNames: string[]) {
  return roleNames.some((role) => role === ROLE.chair || role === ROLE.vice);
}

export function getWorkspaceSectionTitle(section: string) {
  return DEFINITIONS.find((item) => item.section === section)?.label ?? "Workspace";
}

export function getWorkspaceSectionNotice(section: string, roleNames: string[]) {
  const roles = new Set(roleNames);
  if (section === "applications") return "Review applications and approve eligible choir members.";
  if (section === "members") return roles.has(ROLE.secretary) ? "Member details are available here; role assignment remains restricted to choir leadership." : "Member information is shown according to your assigned access.";
  if (section === "attendance" && LEADERS.some((role) => roles.has(role))) return "Your attendance access is limited to your assigned voice section.";
  if (section === "announcements" && (roles.has(ROLE.treasurer) || roles.has(ROLE.accountant)) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice)) return "Your publishing access is limited to payment-related announcements.";
  if (section === "my-contributions") return "You can view your own contribution and payment status only.";
  if (section === "finance" && roles.has(ROLE.singer) && !roles.has(ROLE.treasurer) && !roles.has(ROLE.accountant) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice)) return "You can view your own contribution status only.";
  if (section === "gallery" && ![ROLE.chair, ROLE.vice, ROLE.publicity].some((role) => roles.has(role))) return "You have view-only gallery access.";
  if (section === "events" && ![ROLE.chair, ROLE.vice, ROLE.events].some((role) => roles.has(role))) return "You have view-only access to published events.";
  if (section === "welfare" && roles.has(ROLE.chaplain) && !roles.has(ROLE.welfare) && !roles.has(ROLE.chair) && !roles.has(ROLE.vice)) return "You have read-only access to discipline and welfare information.";
  return "Your navigation and access are determined by your assigned choir role.";
}

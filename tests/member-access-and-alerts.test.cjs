const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { canAccessWorkspaceSection } = require("../.test-build/role-permissions.js");
const { getManagerPushRecipientIds } = require("../.test-build/manager-push-targets.js");
const { getYouTubeVideoId,getYouTubeThumbnailUrl,getYouTubeEmbedUrl } = require("../.test-build/youtube.js");

test("visitor accounts retain read-only gallery, event, rules, profile and inbox access", () => {
  assert.equal(canAccessWorkspaceSection("profile", ["visitor"], "visitor"), true);
  assert.equal(canAccessWorkspaceSection("settings", ["visitor"], "visitor"), true);
  for (const section of ["gallery", "events", "rules", "notifications"]) {
    assert.equal(canAccessWorkspaceSection(section, ["visitor"], "visitor"), true, section);
  }
  for (const section of ["overview", "applications"]) {
    assert.equal(canAccessWorkspaceSection(section, ["visitor"], "visitor"), false, section);
  }
});

test("pending applicants can access only their profile and account settings", () => {
  assert.equal(canAccessWorkspaceSection("profile", ["singer"], "pending"), true);
  assert.equal(canAccessWorkspaceSection("settings", ["singer"], "pending"), true);
  for (const section of ["overview", "applications", "gallery", "events", "rules"]) {
    assert.equal(canAccessWorkspaceSection(section, ["singer"], "pending"), false, section);
  }
});

test("push targets include manager accounts with an existing device subscription even when the legacy flag is false", () => {
  assert.deepEqual(
    getManagerPushRecipientIds([
      { userId: "manager-1", alerts_enabled: false },
      { userId: "manager-2", alerts_enabled: true },
      { userId: "manager-2", alerts_enabled: true },
      { userId: "", alerts_enabled: true },
    ]),
    ["manager-1", "manager-2"],
  );
});

test("the application rules checklist has no decorative checkmark before each rule", () => {
  const source = fs.readFileSync(path.join(__dirname, "../components/member-application-form.tsx"), "utf8");
  assert.doesNotMatch(source, /<strong>\s*✔/);
});

test("a submitted membership application updates the applicant profile to pending", () => {
  const source = fs.readFileSync(path.join(__dirname, "../app/api/member/applications/route.ts"), "utf8");
  assert.match(source, /member_status:\s*"pending"/);
});

const { getNextGalleryPhotoIndex, getGallerySwipeDelta } = require("../.test-build/gallery-viewer.js");
const { WORKSPACE_NAV_GROUPS, getWorkspaceNavigation } = require("../.test-build/role-permissions.js");

test("gallery navigation handles empty lists and clamps at both ends", () => {
  assert.equal(getNextGalleryPhotoIndex(0, 1, 0), -1);
  assert.equal(getNextGalleryPhotoIndex(0, -1, 3), 0);
  assert.equal(getNextGalleryPhotoIndex(2, 1, 3), 2);
  assert.equal(getNextGalleryPhotoIndex(1, -1, 3), 0);
});

test("gallery swipe requires a meaningful horizontal gesture", () => {
  assert.equal(getGallerySwipeDelta(100, 30), 1);
  assert.equal(getGallerySwipeDelta(30, 100), -1);
  assert.equal(getGallerySwipeDelta(100, 80), 0);
});

test("member navigation separates overview and membership from finance operations", () => {
  assert.deepEqual(WORKSPACE_NAV_GROUPS, [
    "OVERVIEW & MEMBERSHIP",
    "MUSIC & ATTENDANCE",
    "COMMUNICATION & CONTENT",
    "FINANCE & OPERATIONS",
    "ACCOUNT",
  ]);
  const managerItems=getWorkspaceNavigation(["manager"],"/member","active");
  assert.ok(managerItems.filter(item=>["overview","applications","members"].includes(item.section)).every(item=>item.group==="OVERVIEW & MEMBERSHIP"));
  assert.ok(managerItems.filter(item=>["finance","events","rules"].includes(item.section)).every(item=>item.group==="FINANCE & OPERATIONS"));
  for (const roles of [["manager"], ["singer"], ["alto_leader"], ["visitor"]]) {
    const items = getWorkspaceNavigation(roles, "/member", roles[0] === "visitor" ? "visitor" : "active");
    assert.ok(items.length>0);
    assert.ok(items.every(item => item.section !== "notifications"));
    assert.equal(canAccessWorkspaceSection("notifications", roles, roles[0] === "visitor" ? "visitor" : "active"), true);
  }
});

test("pending applicants remain limited to profile and settings", () => {
  assert.equal(canAccessWorkspaceSection("notifications", ["singer"], "pending"), false);
  assert.equal(canAccessWorkspaceSection("applications", ["singer"], "pending"), false);
});

test("public and member galleries share the full-screen lightbox and preserve image proportions", () => {
  const publicGallery = fs.readFileSync(path.join(__dirname, "../components/public-album-gallery.tsx"), "utf8");
  const memberGallery = fs.readFileSync(path.join(__dirname, "../components/member-gallery-manager.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(publicGallery, /<GalleryLightbox/);
  assert.match(memberGallery, /<GalleryLightbox/);
  assert.match(styles, /\.album-masonry-grid\{column-count:2/);
  assert.match(styles, /\.member-gallery-photo-grid\s*\{[^}]*column-count:2/);
  const memberCardStart=styles.lastIndexOf(".member-gallery-photo-card {");
  const memberCardEnd=styles.indexOf("}",memberCardStart);
  assert.ok(memberCardStart>=0);
  assert.ok(!styles.slice(memberCardStart,memberCardEnd).includes("aspect-ratio"));
});

test("overview has no inline inbox and the header bell links to notifications", () => {
  const workspace = fs.readFileSync(path.join(__dirname, "../components/member-workspace-tools.tsx"), "utf8");
  const header = fs.readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8");
  const layout = fs.readFileSync(path.join(__dirname, "../app/member/layout.tsx"), "utf8");
  assert.doesNotMatch(workspace, /<MemberNotifications initial=\{rows\[0\]\?\.notifications/);
  const overviewStart=workspace.indexOf('if(section==="overview")');
  const inboxQueryStart=workspace.indexOf('}else if(section==="notifications")',overviewStart);
  assert.doesNotMatch(workspace.slice(overviewStart,inboxQueryStart), /db\.from\("notifications"\)/);
  assert.match(workspace, /section==="notifications"/);
  const bell = fs.readFileSync(path.join(__dirname, "../components/member-notification-bell.tsx"), "utf8");
  assert.match(header, /MemberNotificationBell/);
  assert.match(header, /member-profile-header-link/);
  assert.match(header, /href={\["active","visitor","pending"\]\.includes\(memberStatus\)\?"\/member\/profile":"\/sign-in"}/);
  const globalWorkspace = fs.readFileSync(path.join(__dirname, "../components/global-member-workspace.tsx"), "utf8");
  assert.match(globalWorkspace, /data-member-status={status}/);
  assert.match(globalWorkspace, /WorkspaceDrawer/);
  assert.match(bell, /href={destination}/);
  assert.match(bell, /setDestination\("\/sign-in"\)/);
  assert.match(bell, /setDestination\("\/member\/profile"\)/);
  assert.match(bell, /setDestination\("\/member\/notifications"\)/);
  assert.match(bell, /eq\("recipient_id",user\.id\)/);
  const drawer = fs.readFileSync(path.join(__dirname, "../components/workspace-drawer.tsx"), "utf8");
  const navConfig = fs.readFileSync(path.join(__dirname, "../lib/role-permissions.ts"), "utf8");
  assert.match(drawer, /WORKSPACE_NAV_GROUPS\.map/);
  assert.match(navConfig, /"MUSIC & ATTENDANCE"/);
  assert.match(navConfig, /"COMMUNICATION & CONTENT"/);
  assert.match(navConfig, /"OVERVIEW & MEMBERSHIP"/);
  assert.match(navConfig, /"FINANCE & OPERATIONS"/);
  assert.match(navConfig, /"ACCOUNT"/);
  assert.doesNotMatch(layout, /<ManagerApplicationAlerts/);
});



test("mobile browser theme styling avoids CSS :has and targets older Samsung and Android browsers", () => {
  const globalStyles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  const themeStyles = fs.readFileSync(path.join(__dirname, "../app/theme-scope.css"), "utf8");
  const header = fs.readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8");
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, "../package.json"), "utf8"));
  assert.doesNotMatch(globalStyles + themeStyles, /:has\s*\(/);
  assert.match(header, /classList\.toggle\("has-member-layout-shell"/);
  assert.match(header, /classList\.toggle\("member-status-visitor"/);
  assert.match(header, /classList\.toggle\("member-status-pending"/);
  assert.match(header, /classList\.toggle\("has-member-messages-page"/);
  assert.match(header, /classList\.toggle\("has-member-notifications-inbox"/);
  assert.ok(packageJson.browserslist.includes("samsung >= 14"));
  assert.ok(packageJson.browserslist.includes("chrome >= 87"));
  assert.ok(packageJson.browserslist.includes("and_chr >= 87"));
  assert.ok(packageJson.browserslist.includes("ios_saf >= 14"));
});


test("all approved members can view Songs while visitors and pending applicants cannot", () => {
  assert.equal(canAccessWorkspaceSection("songs", ["singer"], "active"), true);
  assert.equal(canAccessWorkspaceSection("songs", [], "active"), true);
  assert.equal(canAccessWorkspaceSection("songs", ["visitor"], "visitor"), false);
  assert.equal(canAccessWorkspaceSection("songs", ["singer"], "pending"), false);
});

test("public links remain available to visitors and pending applicants while active members use the workspace drawer", () => {
  const header = fs.readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8");
  const drawer = fs.readFileSync(path.join(__dirname, "../components/workspace-drawer.tsx"), "utf8");
  const memberLayout = fs.readFileSync(path.join(__dirname, "../app/member/layout.tsx"), "utf8");
  const appLayout = fs.readFileSync(path.join(__dirname, "../app/layout.tsx"), "utf8");
  const dock = fs.readFileSync(path.join(__dirname, "../components/mobile-dock.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  for (const [href,label] of [["/","Home"],["/gallery","Gallery"],["/songs","Songs"],["/messages","Chat"],["/#about","About"],["/#contact","Contact"],["/#our-story","Our Story"]]) {
    assert.ok(header.includes('href:"' + href + '"'));
    assert.ok(header.includes('label:"' + label + '"'));
  }
  assert.match(header, /workspace-header-menu/);
  assert.match(header, /MemberNotificationBell/);
  assert.match(header, /main-nav/);
  assert.match(header, /memberStatus==="active"/);
  assert.match(header, /jericho:workspace-menu/);
  assert.match(header, /!workspaceDrawerAvailable&&workspaceRoute&&menuOpen/);
  assert.match(drawer, /member-workspace-navigation/);
  assert.doesNotMatch(drawer, /workspace-public-nav/);
  assert.match(memberLayout, /data-member-status={profile\.member_status}/);
  const globalWorkspace = fs.readFileSync(path.join(__dirname, "../components/global-member-workspace.tsx"), "utf8");
  assert.match(globalWorkspace, /status==="active"&&<WorkspaceDrawer/);
  assert.match(appLayout, /<\/div><MobileDock \/><\/body>/);
  assert.match(dock, /className="mobile-dock"/);
  assert.match(dock, /label:"Home"/);
  assert.match(dock, /href:"\/gallery",label:"Gallery"/);
  assert.match(styles, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(dock, /label:"Chat"/);
  assert.match(dock, /label:"Profile"/);
  assert.doesNotMatch(dock, /return null/);
});
test("password inputs have an accessible show and hide control", () => {
  const field = fs.readFileSync(path.join(__dirname, "../components/password-field.tsx"), "utf8");
  const auth = fs.readFileSync(path.join(__dirname, "../components/auth-form.tsx"), "utf8");
  const profile = fs.readFileSync(path.join(__dirname, "../components/profile-settings.tsx"), "utf8");
  assert.ok(field.includes('type={visible?"text":"password"}'));
  assert.match(field, /aria-pressed={visible}/);
  assert.ok(field.includes('"Show "+label.toLowerCase()'));
  assert.match(auth, /<PasswordField label="Password"/);
  assert.match(profile, /<PasswordField label="New password"/);
  assert.match(profile, /<PasswordField label="Confirm new password"/);
});

test("member chat lists current direct-chat summaries with unread previews", () => {
  const page = fs.readFileSync(path.join(__dirname, "../app/messages/page.tsx"), "utf8");
  const chat = fs.readFileSync(path.join(__dirname, "../components/member-chat.tsx"), "utf8");
  const migration = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261221130000_member_chat_uploads_and_notifications.sql"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(page, /rpc\("get_member_direct_chat_list"\)/);
  assert.match(migration, /create or replace function public\.get_member_direct_chat_list\(\)/);
  assert.match(chat, /latest_message_text/);
  assert.match(chat, /member-chat-unread-count/);
  assert.match(chat, /rpc\("get_or_create_direct_conversation"/);
  assert.match(chat, /table:"messages",filter:"conversation_id=eq\."/);
  assert.match(chat, /sender_id:currentUserId/);
  assert.match(chat, /member-chat-avatar/);
  assert.match(styles, /grid-template-columns:\s*30%\s+70%/);
  assert.match(styles, /member-chat-shell\.is-open \.member-chat-sidebar/);
});

test("Songs page exposes the safe public repertoire without authentication or private storage paths", () => {
  const page = fs.readFileSync(path.join(__dirname, "../app/songs/page.tsx"), "utf8");
  const songs = fs.readFileSync(path.join(__dirname, "../components/member-songs.tsx"), "utf8");
  const migration = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261210121244_public_song_library_and_grants.sql"), "utf8");
  assert.match(page, /from\("public_choir_songs"\)/);
  assert.doesNotMatch(page, /auth\.getUser|createSignedUrl|audio_path|sheet_path/);
  assert.match(page, /showAddLink=\{false\}/);
  assert.match(migration, /create or replace view public\.public_choir_songs/);
  assert.match(migration, /grant select on public\.public_choir_songs to anon, authenticated/);
  assert.match(migration, /grant select, insert, update, delete on table public\.choir_songs to authenticated/);
  assert.match(songs, /Added by/);
  assert.match(songs, /View lyrics/);
});

test("YouTube URLs are normalized and only supported YouTube video URLs are accepted", () => {
  assert.equal(getYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(getYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=4"), "dQw4w9WgXcQ");
  assert.equal(getYouTubeVideoId("https://youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(getYouTubeVideoId("https://youtube.com/embed/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(getYouTubeVideoId("https://example.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(getYouTubeVideoId("https://youtu.be/not-a-video1"), null);
  assert.equal(getYouTubeVideoId("not a url"), null);
  assert.match(getYouTubeThumbnailUrl("dQw4w9WgXcQ"), /img\.youtube\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg/);
  assert.match(getYouTubeEmbedUrl("dQw4w9WgXcQ"), /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1/);
});

test("active members can submit YouTube-only songs from the member repertoire workflow", () => {
  const manager = fs.readFileSync(path.join(__dirname, "../components/member-workspace-tools.tsx"), "utf8");
  const songs = fs.readFileSync(path.join(__dirname, "../components/member-songs.tsx"), "utf8");
  const page = fs.readFileSync(path.join(__dirname, "../app/songs/page.tsx"), "utf8");
  const policyMigration = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261210130000_member_youtube_repertoire_links.sql"), "utf8");
  const grantsMigration = fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261210121244_public_song_library_and_grants.sql"), "utf8");
  assert.match(manager, /const canSubmitSongLink=section==="songs"/);
  assert.match(manager, /field\("YouTube link"/);
  assert.match(manager, /getYouTubeVideoId\(youtubeUrl\)/);
  assert.match(manager, /youtube_url:youtubeUrl\.trim\(\)\|\|null/);
  assert.match(manager, /insert\(\{\.\.\.song,[\s\S]*?\}\)\.select\("id"\)\.single\(\)/);
  assert.match(songs, /member-song-cover/);
  assert.match(songs, /getYouTubeEmbedUrl\(videoId,false\)/);
  assert.match(songs, /title={song.title\+" — YouTube"}/);
  assert.doesNotMatch(songs, /Play here|Open on YouTube|onDoubleClick|member-song-embed/);
  assert.match(page, /public_choir_songs/);
  assert.match(policyMigration, /Active members submit YouTube songs/);
  assert.match(policyMigration, /audio_path is null/);
  assert.match(policyMigration, /sheet_path is null/);
  assert.match(grantsMigration, /grant select, insert, update, delete/);
});

test("gallery uploads use the server-side WebP pipeline with stable thumbnails and progress", () => {
  const gallery = fs.readFileSync(path.join(__dirname, "../components/member-gallery-manager.tsx"), "utf8");
  const imageClient = fs.readFileSync(path.join(__dirname, "../lib/image-upload-client.ts"), "utf8");
  const imageRoute = fs.readFileSync(path.join(__dirname, "../app/api/member/images/route.ts"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(gallery, /uploadOptimizedImage/);
  assert.match(imageClient, /api\/member\/images/);
  assert.match(imageRoute, /resize\(\{width: 1600, height: 1600/);
  assert.match(imageRoute, /resize\(\{width: 400, height: 400/);
  assert.match(imageRoute, /webp\(\{quality: 82/);
  assert.match(imageRoute, /rotate\(\)/);
  assert.match(imageRoute, /cacheControl: "31536000"/);
  assert.match(gallery, /Promise\.allSettled/);
  assert.match(gallery, /start\+=4/);
  assert.match(gallery, /setUploadProgress/);
  assert.match(gallery, /Optimizing and uploading/);
  assert.match(styles, /member-gallery-upload-progress/);
});

test("public Gallery navigation opens the light album page for all account states", () => {
  const page = fs.readFileSync(path.join(__dirname, "../app/gallery/page.tsx"), "utf8");
  const dock = fs.readFileSync(path.join(__dirname, "../components/mobile-dock.tsx"), "utf8");
  const header = fs.readFileSync(path.join(__dirname, "../components/site-header.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(page, /PublicAlbumGallery/);
  assert.doesNotMatch(page, /redirect\(|sign-in/);
  assert.ok(dock.includes('href:"/gallery",label:"Gallery"'));
  assert.ok(header.includes('{href:"/gallery",label:"Gallery"}'));
  assert.match(header, /has-public-gallery-page/);
  assert.match(styles, /body\.has-public-gallery-page/);
  assert.match(styles, /\.site-footer\{padding-bottom:0!important/);
});

test("each public song card contains one YouTube iframe and no duplicate playback controls", () => {
  const songs = fs.readFileSync(path.join(__dirname, "../components/member-songs.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(songs, /getYouTubeEmbedUrl\(videoId,false\)/);
  assert.match(songs, /<iframe/);
  assert.doesNotMatch(songs, /playingSongId|setPlayingSongId|Play here|Open on YouTube|member-song-embed|member-song-actions/);
  assert.match(styles, /\.member-song-cover iframe/);
});


test("direct chat supports long-press copy and sender-only message unsend", () => {
  const chat = fs.readFileSync(path.join(__dirname, "../components/member-chat.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(chat, /onTouchStart=\{\(\)=>startMessagePress\(message\.id\)\}/);
  assert.match(chat, /member-chat-message-menu/);
  assert.match(chat, /navigator\.clipboard\?\.writeText/);
  assert.match(chat, /sender_id!==currentUserId/);
  assert.match(chat, /update\(\{body:null,media_url:null,deleted_at:new Date\(\)\.toISOString\(\)\}\)/);
  assert.match(chat, /eq\("sender_id",currentUserId\)\.is\("deleted_at",null\)/);
  assert.match(chat, /member-chat-message-actions/);
  assert.match(styles, /member-chat-message-row\.own-message:hover \.member-chat-message-actions/);
  assert.match(styles, /\.member-chat-message-menu/);
});

test("desktop member header keeps the selected navigation link underline-only", () => {
  const styles = fs.readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");
  assert.match(styles, /desktop-member-nav \.desktop-nav-link\[aria-current="page"\][\s\S]*?background:transparent!important/);
  assert.match(styles, /border-radius:0!important/);
  assert.match(styles, /desktop-member-nav \.desktop-nav-link\.is-active::after/);
});

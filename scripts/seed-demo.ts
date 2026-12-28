/**
 * Demo seed — wipes the database and installs a complete, realistic
 * workspace for client demonstrations: "Beacon", a fictional startup
 * building a customer-messaging platform.
 *
 * Everything is authored, not generated: issue titles read like real work,
 * cycles straddle today's date, project updates are written in a human
 * voice, and the activity spread follows how small product teams actually
 * move. Dates are computed relative to the seed run so the demo never
 * looks stale.
 *
 * Credentials after seeding:
 *   maya@beaconhq.io / demo1234  (Maya Chen — eng lead, workspace owner)
 * Every member shares the same password; only Maya's sign-in matters.
 *
 * Users and accounts are direct-inserted with better-auth's own password
 * hashing rather than sign-up API calls — deliberately, because the
 * environment has a live Resend key and sign-up would dispatch real
 * verification emails to fictional addresses.
 *
 * Audit events are intentionally absent: audit records domain actor
 * behavior and a seed script is infrastructure, not an actor (same
 * precedent as the scale-probe seed).
 *
 * DESTRUCTIVE: requires --reset. The flag is the confirmation.
 *
 *   NODE_ENV=development bun scripts/seed-demo.ts --reset
 */

import { hashPassword } from "better-auth/crypto";
import { eq, sql } from "drizzle-orm";
import { generateKeyBetween } from "fractional-indexing";

import { db } from "@/db";
import {
  account,
  auditEvent,
  comment,
  cycle,
  invitation,
  issue,
  issueLabel,
  issueRelation,
  label,
  member,
  organization,
  project,
  projectUpdate,
  savedView,
  team,
  teamMember,
  teamSettings,
  user,
  workflowState,
} from "@/db/schema";
import { bootstrapTeamGraph, seedWorkspaceLabels } from "@/db/seed";
import { serializeFilters } from "@/features/issue/filter-params";
import { isEntityColor, isEntityIcon } from "@/lib/entity-icon";

// ─────────────────────────────────────────────────────────────
// Time anchors — everything keys off "now" so the demo is always current.
// ─────────────────────────────────────────────────────────────

const NOW = Date.now();
const DAY = 86_400_000;

/** n days ago, with an hour offset so timestamps don't share one time of day. */
function ago(days: number, hour = 10): Date {
  const d = new Date(NOW - days * DAY);
  d.setUTCHours(hour, Math.floor((days * 37) % 50) + 5, 0, 0);
  return d;
}

/** n days from now (negative = past) as a YYYY-MM-DD date string. */
function dateOffset(days: number): string {
  return new Date(NOW + days * DAY).toISOString().slice(0, 10);
}

function id() {
  return crypto.randomUUID();
}

// ─────────────────────────────────────────────────────────────
// The company. Beacon — a customer-messaging platform for small
// support teams. Founded July 2026 in-universe; the workspace has
// five months of history behind it.
// ─────────────────────────────────────────────────────────────

const ORG = { name: "Beacon", slug: "beacon" };
const PASSWORD = "demo1234";

const PEOPLE = [
  {
    key: "maya",
    name: "Maya Chen",
    email: "maya@beaconhq.io",
    role: "owner",
    joinedDays: 154,
  },
  {
    key: "daniel",
    name: "Daniel Okafor",
    email: "daniel@beaconhq.io",
    role: "member",
    joinedDays: 154,
  },
  {
    key: "anais",
    name: "Anaïs Laurent",
    email: "anais@beaconhq.io",
    role: "member",
    joinedDays: 147,
  },
  {
    key: "james",
    name: "James Park",
    email: "james@beaconhq.io",
    role: "member",
    joinedDays: 140,
  },
  {
    key: "priya",
    name: "Priya Nair",
    email: "priya@beaconhq.io",
    role: "admin",
    joinedDays: 119,
  },
  {
    key: "sofia",
    name: "Sofia Reyes",
    email: "sofia@beaconhq.io",
    role: "member",
    joinedDays: 105,
  },
  {
    key: "leo",
    name: "Leo Martins",
    email: "leo@beaconhq.io",
    role: "member",
    joinedDays: 91,
  },
  {
    key: "tom",
    name: "Tom Becker",
    email: "tom@beaconhq.io",
    role: "member",
    joinedDays: 77,
  },
  {
    key: "sarah",
    name: "Sarah Kim",
    email: "sarah@beaconhq.io",
    role: "member",
    joinedDays: 63,
  },
] as const;

type PersonKey =
  | (typeof PEOPLE)[number]["key"]
  | (typeof TANDEM_PEOPLE)[number]["key"];

const TEAMS = [
  {
    key: "eng",
    name: "Engineering",
    members: ["maya", "daniel", "sofia", "james", "sarah"] as PersonKey[],
    cadenceWeeks: 2,
    archivedDaysAgo: null,
    icon: "terminal",
    color: "indigo",
  },
  {
    key: "des",
    name: "Design",
    members: ["anais", "tom", "maya"] as PersonKey[],
    cadenceWeeks: null,
    archivedDaysAgo: null,
    icon: "palette",
    color: "pink",
  },
  {
    key: "gro",
    name: "Growth",
    members: ["priya", "leo", "sofia"] as PersonKey[],
    cadenceWeeks: 2,
    archivedDaysAgo: null,
    icon: "trending-up",
    color: "green",
  },
  {
    key: "ops",
    name: "Ops",
    members: [] as PersonKey[],
    cadenceWeeks: null,
    archivedDaysAgo: 68, // folded into Engineering in early October
    icon: "wrench",
    color: "slate",
  },
] as const;

// Workspace labels — Bug/Feature/Improvement are already seeded by the
// bootstrap. Team labels are scoped to their team.
const EXTRA_WORKSPACE_LABELS = [
  { name: "Customer request", color: "#F2994A" },
  { name: "Documentation", color: "#8A8F98" },
] as const;

const TEAM_LABELS: Record<string, { name: string; color: string }[]> = {
  eng: [
    { name: "Tech debt", color: "#8A8F98" },
    { name: "Security", color: "#9B51E0" },
    { name: "Performance", color: "#26B5CE" },
  ],
  des: [
    { name: "Polish", color: "#E8729C" },
    { name: "Research", color: "#F2C94C" },
  ],
  gro: [
    { name: "Experiment", color: "#4CAF7D" },
    { name: "Content", color: "#56C0E0" },
  ],
};

// ─────────────────────────────────────────────────────────────
// Projects — the cross-team story arcs. Health is the lead's honest
// self-assessment; the updates are the most-read prose in the demo,
// so they're written like people actually write them.
// ─────────────────────────────────────────────────────────────

const PROJECTS = [
  {
    key: "inbox",
    icon: "inbox",
    color: "blue",
    name: "Unified Inbox v2",
    lead: "maya",
    status: "started",
    startDaysAgo: 74,
    targetDaysFromNow: 32,
    description:
      "Rebuild the shared inbox around threads instead of tickets.\n\nGoals: sub-second thread switching at 5k+ messages, realtime presence that survives flaky networks, and a composer agents don't fight. Success metric: median first-response time for pilot customers down 25% by end of January.",
    updates: [
      {
        health: "on_track",
        ageDays: 27,
        by: "maya",
        body: "Schema migration is behind us and the cursor pagination held up in load testing — 5k-message inboxes page in at ~90ms. Composer plain-text MVP is behind the flag for internal use; the team has been living in it all week and the bug list is short. Next: rich text and the realtime presence hardening.",
      },
      {
        health: "on_track",
        ageDays: 13,
        by: "maya",
        body: "Presence survived the chaos testing except one real bug: sleeping laptops drop the heartbeat and don't rejoin cleanly (Daniel is on it — ENG-42 is the repro). Virtualized scrolling landed and the difference on Northfork-sized inboxes is dramatic. Scope check: typing indicators stay cut for January.",
      },
      {
        health: "on_track",
        ageDays: 1,
        by: "maya",
        body: "Heading into the year-end freeze in good shape. Remaining before the pilot: composer rich text (in review now), draft persistence, and the search backend. We told Northfork mid-January and that still holds — the freeze means no deploys Dec 22–Jan 2, which is already priced into the plan.",
      },
    ],
  },
  {
    key: "onboarding",
    icon: "rocket",
    color: "green",
    name: "Self-serve onboarding revamp",
    lead: "priya",
    status: "started",
    startDaysAgo: 47,
    targetDaysFromNow: 4,
    description:
      "Cut time-to-first-value for trial workspaces. Today a new trial takes ~40 minutes to invite the team and connect a channel; most never finish. Target: first message answered within 10 minutes of signup, without a human involved.",
    updates: [
      {
        health: "at_risk",
        ageDays: 14,
        by: "priya",
        body: "Honest check-in: activation moved 31% → 35% in two weeks, not the 45% we need. The checklist helps but the channel-connect step is where trials still die. Anaïs and I are recutting the welcome sequence around connecting email first, before anything else.",
      },
      {
        health: "at_risk",
        ageDays: 4,
        by: "priya",
        body: "The sample-data generator is the unblocking piece — trials who see a populated inbox convert at roughly 2x in the early cohort (small n, but directionally clear). Sarah is mid-build; if it slips past the 19th we ship the email-first reorder without it and iterate in January. Not slipping the whole project again.",
      },
    ],
  },
  {
    key: "soc2",
    icon: "shield",
    color: "indigo",
    name: "SOC 2 Type II",
    lead: "james",
    status: "started",
    startDaysAgo: 89,
    targetDaysFromNow: 66,
    description:
      "Type II observation window runs through January. Evidence collection is mostly automated now; the remaining work is SAML for the two enterprise prospects in procurement, audit-log export, and closing out the pen-test items.",
    updates: [
      {
        health: "on_track",
        ageDays: 25,
        by: "james",
        body: "Auditor has everything for the window except the access-review evidence, which is now automated weekly. Pen-test came back clean except the stored-XSS finding — that's fixed and verified (Daniel, turned around in two days). Enterprise pressure is real: Copperline's procurement literally gates on the report.",
      },
      {
        health: "on_track",
        ageDays: 6,
        by: "james",
        body: "SAML is the last big rock. Okta metadata flow works in staging; Azure AD is the untested variant and the one Copperline actually uses. Audit-log export is scoped for the first January cycle. No red flags for the window itself.",
      },
    ],
  },
  {
    key: "ai",
    icon: "sparkles",
    color: "violet",
    name: "AI reply suggestions",
    lead: "maya",
    status: "planned",
    startDaysAgo: null,
    targetDaysFromNow: 90,
    description:
      "Suggest first-draft replies from the workspace's own history. Exploratory — the privacy review and the quality bar both gate this before any customer sees anything. No hallucinated answers to angry customers, ever.",
    updates: [],
  },
  {
    key: "pricing",
    icon: "gem",
    color: "amber",
    name: "Pricing & packaging v2",
    lead: "priya",
    status: "planned",
    startDaysAgo: null,
    targetDaysFromNow: 59,
    description:
      "Move from flat-per-seat to a usage component (conversations resolved). Growth owns the packaging story; Engineering owns metering. Target: in front of customers before the February board meeting.",
    updates: [],
  },
  {
    key: "sunset",
    icon: "umbrella",
    color: "slate",
    name: "Legacy dashboard sunset",
    lead: "daniel",
    status: "paused",
    startDaysAgo: 96,
    targetDaysFromNow: null,
    description:
      "Retire the v1 analytics dashboard once inbox-native reporting ships. Paused in October — the reporting it depends on slipped, and SOC 2 ate the capacity. Revisit in February.",
    updates: [
      {
        health: "at_risk",
        ageDays: 61,
        by: "daniel",
        body: "Pausing this honestly rather than letting it zombie. 12% of active accounts still open the legacy dashboard weekly — mostly for the tag-reporting that inbox-native reporting doesn't cover yet. Sunset is the right call, but not before parity. Parking until February.",
      },
    ],
  },
  {
    key: "brand",
    icon: "feather",
    color: "pink",
    name: "Brand refresh",
    lead: "anais",
    status: "completed",
    startDaysAgo: 119,
    targetDaysFromNow: -24,
    description:
      "New wordmark, palette, and voice across product and marketing. Shipped with the November site relaunch.",
    updates: [
      {
        health: "on_track",
        ageDays: 26,
        by: "anais",
        body: "Done and shipped with the site relaunch. Product surfaces migrated except two legacy email templates, which die with the drip rewrite in December. Closing this out — thanks everyone for the patience during the in-between weeks.",
      },
    ],
  },
  {
    key: "website",
    icon: "globe",
    color: "teal",
    name: "Marketing site migration",
    lead: "priya",
    status: "completed",
    startDaysAgo: 130,
    targetDaysFromNow: -45,
    archivedDaysAgo: 38,
    description:
      "Move the marketing site off the legacy CMS onto the new stack. Completed in October and archived — kept for history.",
    updates: [],
  },
] as const;

// ─────────────────────────────────────────────────────────────
// Cycles. Engineering runs 2-week cycles since mid-October; today
// falls inside cycle 5, which is what a demo should open to.
// Growth aligned its cadence when the team formed in November.
// Design honestly doesn't run cycles — no cadence configured.
// ─────────────────────────────────────────────────────────────

type CycleSpec = {
  number: number;
  startsDaysAgo: number;
  endsDaysAgo: number;
  status: "completed" | "active" | "upcoming";
};

const ENG_CYCLES: CycleSpec[] = [
  { number: 1, startsDaysAgo: 64, endsDaysAgo: 51, status: "completed" }, // Oct 12–25
  { number: 2, startsDaysAgo: 50, endsDaysAgo: 37, status: "completed" }, // Oct 26–Nov 8
  { number: 3, startsDaysAgo: 36, endsDaysAgo: 23, status: "completed" }, // Nov 9–22
  { number: 4, startsDaysAgo: 22, endsDaysAgo: 9, status: "completed" }, // Nov 23–Dec 6
  { number: 5, startsDaysAgo: 8, endsDaysAgo: -5, status: "active" }, // Dec 7–20 ← today inside
  { number: 6, startsDaysAgo: -6, endsDaysAgo: -19, status: "upcoming" }, // Dec 21–Jan 3
];

const GRO_CYCLES: CycleSpec[] = [
  { number: 1, startsDaysAgo: 36, endsDaysAgo: 23, status: "completed" },
  { number: 2, startsDaysAgo: 22, endsDaysAgo: 9, status: "completed" },
  { number: 3, startsDaysAgo: 8, endsDaysAgo: -5, status: "active" },
  { number: 4, startsDaysAgo: -6, endsDaysAgo: -19, status: "upcoming" },
];

// ─────────────────────────────────────────────────────────────
// Issues — the heart of the demo. Authored, never generated.
//
//   state:    backlog | todo | progress | review | done | canceled
//             (review = the custom "In Review" state, ENG only)
//   priority: 1 urgent · 2 high · 3 medium · 4 low · 0/omit none
//   cycle:    cycle number within the team; omit for no cycle
//   age:      days since creation — the engine sorts by it so
//             issue numbers always match chronology
//   due:      days from now (negative = overdue)
// ─────────────────────────────────────────────────────────────

type IssueSpec = {
  key?: string;
  title: string;
  state: "backlog" | "todo" | "progress" | "review" | "done" | "canceled";
  priority?: 1 | 2 | 3 | 4;
  assignee?: PersonKey;
  creator?: PersonKey;
  project?: string;
  cycle?: number;
  labels?: string[];
  estimate?: 1 | 2 | 3 | 5 | 8;
  due?: number;
  age: number;
  description?: string;
  comments?: [PersonKey, string, number][];
  parentKey?: string;
};

const ENG_ISSUES: IssueSpec[] = [
  // ── Active cycle (5) — what the board opens to ─────────────
  {
    key: "presence",
    title: "Realtime sync drops presence after laptop sleep",
    state: "progress",
    priority: 1,
    assignee: "daniel",
    project: "inbox",
    cycle: 5,
    labels: ["Bug"],
    estimate: 3,
    age: 6,
    description:
      "Repro from the chaos tests: close the lid for 5+ minutes, reopen — the socket reconnects and auth succeeds, but the presence channel never rejoins, so the agent looks offline to everyone else until a full reload.\n\nNorthfork hit this in the wild on their second pilot day, so it's not theoretical.",
    comments: [
      [
        "daniel",
        "Found it — the rejoin fires before the auth confirm resolves, so the server rejects it as unauthenticated and nothing retries. Ordering the join after the confirm fixes the repro. Writing the test first.",
        4,
      ],
      [
        "maya",
        "Nice. Keep the fix narrow — presence hardening is the only thing between us and the pilot, don't let it absorb the retry-backlog rewrite.",
        3,
      ],
      [
        "sofia",
        "Confirming the optimistic-online row hides this in most cases, which is why it felt intermittent. The UI believes the socket, not the channel.",
        2,
      ],
    ],
  },
  {
    key: "composer",
    title: "Message composer rewrite — rich text with markdown shortcuts",
    state: "review",
    priority: 2,
    assignee: "sofia",
    project: "inbox",
    cycle: 5,
    labels: ["Feature"],
    estimate: 5,
    age: 9,
    description:
      "Replace the plain-text MVP with the real composer. Markdown-style shortcuts (not a toolbar — agents type), paste-to-attach, and draft autosave every 2 seconds.\n\nInteraction spec is in the Design project (Anaïs signed off on the mention popover behavior last week).",
    comments: [
      [
        "anais",
        "Reviewed the branch — the mention popover escape behavior matches the spec now. One nit: the code-block shortcut eats the backtick on empty lines, pinged Sofia on it.",
        3,
      ],
      [
        "sofia",
        "Fixed the backtick thing and added a test. Otherwise this is ready pending the draft-persistence decision — ship both together or land this first?",
        1,
      ],
    ],
  },
  {
    title: "Thread panel virtualized scrolling for 5k+ message inboxes",
    state: "progress",
    priority: 2,
    assignee: "sarah",
    project: "inbox",
    cycle: 5,
    labels: ["Performance"],
    estimate: 5,
    age: 8,
    description:
      "The load-test numbers said the data layer was fine — the remaining jank is pure rendering. Virtualize the thread panel; keep the scroll position stable when new messages arrive at the bottom.",
    comments: [
      [
        "sarah",
        "Windowing is in and the 5k scroll is smooth. The sticky-position case is the last edge: a burst of 20+ incoming messages still jumps you. Matching what Slack does (hold position unless already at the bottom).",
        3,
      ],
    ],
  },
  {
    title: "Server-side search across message bodies",
    state: "progress",
    priority: 2,
    assignee: "daniel",
    project: "inbox",
    cycle: 5,
    estimate: 5,
    age: 7,
    description:
      "Postgres tsvector over message bodies, scoped per workspace. Ranking v1 is recency-weighted — anything fancier is a separate project.\n\nPrivacy note: search must respect channel visibility the same way the inbox does. No leaking private-channel content through results.",
  },
  {
    title: "Composer loses draft when navigating away",
    state: "todo",
    priority: 2,
    assignee: "sofia",
    cycle: 5,
    labels: ["Bug", "Customer request"],
    estimate: 2,
    age: 5,
    description:
      "Second report this month (Northfork, then Alto Health): agents write a long reply, click a thread to check something, come back — draft is gone.\n\nAutosave per-thread, restore on return, and warn on navigation away from non-empty composers. This is the single most-repeated complaint from the pilot cohort.",
    comments: [
      [
        "maya",
        "Bumping this — it's cheap and it's the loudest pilot complaint. If it lands with the composer rewrite anyway, even better.",
        4,
      ],
    ],
  },
  {
    title: "Inline images render broken for email-sourced messages",
    state: "progress",
    priority: 3,
    assignee: "sarah",
    cycle: 5,
    labels: ["Bug"],
    estimate: 2,
    age: 6,
    description:
      "Messages that arrive through the email channel inline their images as cid: references. We proxy attachments but never rewrite the cid scheme, so every inline image renders as a broken frame.\n\nCopperline screenshots are the canonical repro.",
  },
  {
    title: "Rate limiting for the public API (token bucket per key)",
    state: "progress",
    priority: 2,
    assignee: "james",
    project: "soc2",
    cycle: 5,
    labels: ["Security"],
    estimate: 3,
    age: 8,
    description:
      "Per-API-key token bucket, 600 req/min default with per-workspace overrides. 429s need a Retry-After header and a body that says what happened in plain language — integrators are humans.\n\nThis is on the SOC 2 availability control and Copperline's security questionnaire both.",
  },
  {
    title: "Keyboard navigation between threads (j/k, then act)",
    state: "progress",
    priority: 3,
    assignee: "maya",
    project: "inbox",
    cycle: 5,
    labels: ["Feature"],
    estimate: 2,
    due: 0,
    age: 5,
  },
  {
    key: "sampledata",
    title: "Sample-data workspace generator for trial accounts",
    state: "progress",
    priority: 2,
    assignee: "sarah",
    project: "onboarding",
    cycle: 5,
    labels: ["Feature"],
    estimate: 5,
    age: 10,
    description:
      "Trials land in an empty workspace and an empty inbox teaches nobody anything. Generate a believable demo workspace on demand — a dozen realistic threads in varied states, a couple of teammates, history that feels lived-in.\n\nPriya's funnel data says populated trials convert at roughly 2x. This is the activation lever.",
    comments: [
      [
        "priya",
        "Whatever you do, make the sample content feel real — names, timestamps spread over days, actual sentences. Fake-looking demo data is worse than none, it reads as a toy.",
        9,
      ],
      [
        "sarah",
        "Completely agree — writing it as authored content, not lorem ipsum. Dates computed relative to when the trial signs up so it never looks stale.",
        8,
      ],
    ],
  },
  {
    title: "Flaky test: websocket reconnect race fails CI about 1 in 8 runs",
    state: "progress",
    priority: 3,
    assignee: "james",
    cycle: 5,
    labels: ["Tech debt"],
    estimate: 2,
    age: 4,
    description:
      "The reconnect test depends on wall-clock timing and CI runners are slow exactly when you don't want them to be. It's training everyone to retry-and-ignore, which is how real regressions will slip through later.\n\nEither control the clock in the test or drop it — a flaky test is worse than no test.",
  },
  {
    title: "Thread list flickers briefly on optimistic append",
    state: "done",
    priority: 3,
    assignee: "sarah",
    cycle: 5,
    labels: ["Bug"],
    estimate: 2,
    age: 6,
  },
  {
    title: "Inbox rows — hover contrast too subtle in dark mode",
    state: "done",
    priority: 4,
    assignee: "sofia",
    cycle: 5,
    labels: ["Improvement"],
    estimate: 1,
    age: 7,
  },
  {
    title: "Presence heartbeat — quiet the noisy reconnect logging",
    state: "done",
    priority: 4,
    assignee: "daniel",
    cycle: 5,
    labels: ["Tech debt"],
    estimate: 1,
    age: 8,
  },
  // ── Upcoming cycle (6) — planned over the freeze ───────────
  {
    title: "SAML SSO — Okta first, metadata-driven config",
    state: "todo",
    priority: 2,
    assignee: "james",
    project: "soc2",
    cycle: 6,
    labels: ["Feature", "Security"],
    estimate: 8,
    age: 12,
    description:
      "Workspace-admin-configurable SAML: paste the IdP metadata URL, we do the rest. Okta is the reference implementation, but Azure AD must work — that's what Copperline actually runs, and their procurement gates on it.\n\nSCIM is explicitly out of scope here (separate spike).",
    comments: [
      [
        "james",
        "Okta flow works end-to-end in staging. Azure is the wild card — their metadata shape differs just enough. Timeboxed a day for it in cycle 6, will flag early if it expands.",
        5,
      ],
    ],
  },
  {
    title: "Audit log export — CSV download plus webhook sink",
    state: "todo",
    priority: 3,
    assignee: "james",
    project: "soc2",
    cycle: 6,
    labels: ["Feature"],
    estimate: 5,
    age: 11,
  },
  {
    title: "Metering infrastructure for usage-based pricing",
    state: "todo",
    priority: 2,
    assignee: "daniel",
    project: "pricing",
    cycle: 6,
    estimate: 5,
    age: 7,
    description:
      "Count conversations-resolved per workspace per day, piped somewhere billing can read it. Boring, correct, auditable — this feeds invoices, so no cleverness.\n\nSchema review with me before anything merges.",
  },
  {
    title: "Draft persistence — per-thread autosave and restore",
    state: "todo",
    priority: 2,
    assignee: "sofia",
    project: "inbox",
    cycle: 6,
    labels: ["Feature"],
    estimate: 3,
    age: 5,
  },
  // ── Recently completed (cycle 4 and earlier) ───────────────
  {
    title: "Message data model migration — threads v2 schema",
    state: "done",
    assignee: "daniel",
    project: "inbox",
    cycle: 4,
    estimate: 5,
    age: 24,
    comments: [
      [
        "daniel",
        "Migration ran in 4 minutes on the production copy. Kept the dual-write for a week as planned; cutting over reads tomorrow.",
        20,
      ],
      [
        "maya",
        "Clean work. The zero-downtime writeup in the description is going straight into the SOC 2 evidence folder as change-management proof.",
        18,
      ],
    ],
  },
  {
    title: "Cursor pagination for the thread list API",
    state: "done",
    assignee: "sarah",
    project: "inbox",
    cycle: 4,
    labels: ["Performance"],
    estimate: 3,
    age: 22,
  },
  {
    title: "WebSocket channel authentication",
    state: "done",
    assignee: "daniel",
    project: "inbox",
    cycle: 4,
    labels: ["Security"],
    estimate: 3,
    age: 21,
  },
  {
    title: "Composer plain-text MVP behind the internal flag",
    state: "done",
    assignee: "sofia",
    project: "inbox",
    cycle: 4,
    estimate: 3,
    age: 20,
  },
  {
    title: "Pen-test remediation: stored XSS via message subject lines",
    state: "done",
    priority: 1,
    assignee: "daniel",
    project: "soc2",
    cycle: 3,
    labels: ["Security", "Bug"],
    estimate: 2,
    age: 34,
    description:
      "Pen-test finding 2025-11-B (severity: high): subjects render unescaped in the legacy thread list, so a crafted email subject executes script in an agent's session.\n\nFix, verify with the researchers, and audit every other place subjects render — assume there are more.",
    comments: [
      [
        "daniel",
        "Fixed and verified — researchers confirmed the remediation same week. Found two more render sites in the audit; both already escaped. Writeup attached to the evidence folder.",
        30,
      ],
    ],
  },
  {
    title: "Inbox endpoint p95 regression after the v2.14 deploy",
    state: "done",
    priority: 1,
    assignee: "james",
    cycle: 3,
    labels: ["Performance"],
    estimate: 3,
    age: 33,
    description:
      "p95 on /threads went 180ms → 900ms right after the v2.14 deploy. Northfork felt it. Rollback is the first answer, understanding is the second.",
    comments: [
      [
        "james",
        "N+1 on the label join — the deploy moved label resolution out of the materialized path. Hotfix is out, p95 back under 200ms. Adding a query-count assertion to the load test so this class of regression fails CI instead of customers.",
        32,
      ],
    ],
  },
  {
    title: "Webhook delivery retries with exponential backoff",
    state: "done",
    assignee: "daniel",
    cycle: 3,
    estimate: 3,
    age: 30,
  },
  {
    title: "Duplicate delivery when customers retry failed webhooks",
    state: "done",
    priority: 2,
    assignee: "daniel",
    cycle: 2,
    labels: ["Bug"],
    estimate: 2,
    age: 44,
    comments: [
      [
        "daniel",
        "Root cause: retries didn't carry the idempotency key forward. Fixed, and the delivery log now shows the retry chain explicitly so support can answer 'did this fire twice?' without a database query.",
        41,
      ],
    ],
  },
  {
    title: "Workspace setup checklist backend",
    state: "done",
    assignee: "sarah",
    project: "onboarding",
    cycle: 2,
    labels: ["Feature"],
    estimate: 3,
    age: 40,
  },
  {
    title: "Invite email deliverability — SPF/DKIM alignment",
    state: "done",
    assignee: "james",
    project: "onboarding",
    cycle: 2,
    age: 42,
    description:
      "Invites to corporate domains were landing in spam at roughly 1 in 5. Aligned SPF and DKIM on the sending domain and moved invites onto the transactional subdomain.",
  },
  {
    title: "Trial onboarding funnel instrumentation",
    state: "done",
    assignee: "sarah",
    project: "onboarding",
    cycle: 1,
    estimate: 2,
    age: 55,
  },
  {
    title: "Feature-flag service — replace the env-var sprawl",
    state: "done",
    assignee: "james",
    cycle: 1,
    labels: ["Tech debt"],
    estimate: 5,
    age: 58,
  },
  {
    title: "CSV import chokes on UTF-8 BOM",
    state: "done",
    priority: 4,
    assignee: "sofia",
    labels: ["Bug"],
    estimate: 1,
    age: 38,
  },
  {
    title: "Health-check endpoint for the uptime monitor",
    state: "done",
    assignee: "james",
    estimate: 1,
    age: 62,
  },
  // ── Todo / backlog — the honest pile every team carries ────
  {
    key: "api-ga",
    title: "Public API v1 — GA readiness",
    state: "todo",
    priority: 3,
    assignee: "daniel",
    age: 15,
    description:
      "The API has been 'beta' since September and integrators are building on it regardless — Copperline has two production workflows on it already. GA means: reference docs that don't lie, a written deprecation policy, and SDK version pinning.",
  },
  {
    title: "API reference documentation",
    state: "todo",
    priority: 3,
    assignee: "maya",
    labels: ["Documentation"],
    due: 3,
    age: 14,
    parentKey: "api-ga",
  },
  {
    title: "Deprecation policy — written and published",
    state: "backlog",
    priority: 4,
    labels: ["Documentation"],
    age: 14,
    parentKey: "api-ga",
  },
  {
    title: "SDK version pinning strategy",
    state: "backlog",
    priority: 4,
    assignee: "daniel",
    age: 13,
    parentKey: "api-ga",
  },
  {
    title: "Encrypt message bodies at rest — key rotation design",
    state: "backlog",
    priority: 2,
    assignee: "james",
    project: "soc2",
    labels: ["Security"],
    age: 18,
    description:
      "Not required for Type II strictly, but Copperline's questionnaire asks directly and 'we rotate envelope keys quarterly' is a much better answer than a paragraph of hand-waving. Design first — rotation of live data is the dangerous part.",
  },
  {
    title: "Data retention controls per workspace",
    state: "backlog",
    priority: 2,
    project: "soc2",
    labels: ["Security", "Feature"],
    age: 17,
  },
  {
    title: "Timezone offset wrong in message timestamps for half-hour zones",
    state: "todo",
    priority: 4,
    labels: ["Bug"],
    estimate: 1,
    age: 12,
    description:
      "Adelaide and Kathmandu render an hour off. We're almost certainly truncating the offset minutes somewhere — a customer in Adelaide noticed, which means it's real.",
  },
  {
    title: "Snooze threads until a date",
    state: "backlog",
    priority: 4,
    project: "inbox",
    labels: ["Feature", "Customer request"],
    age: 26,
  },
  {
    title: "Undo send — 10 second window",
    state: "todo",
    priority: 3,
    assignee: "maya",
    project: "inbox",
    labels: ["Feature", "Customer request"],
    estimate: 3,
    due: -2,
    age: 25,
    comments: [
      [
        "maya",
        "Fourth time this has come up in pilot feedback. It's cheap because outbound already queues — the window is just a delay on the worker.",
        20,
      ],
    ],
  },
  {
    title: "Collision detection when two agents open the same thread",
    state: "backlog",
    priority: 3,
    project: "inbox",
    labels: ["Feature"],
    age: 24,
  },
  {
    title: "Typing indicators in the composer",
    state: "backlog",
    priority: 4,
    project: "inbox",
    age: 23,
    comments: [
      [
        "maya",
        "Deliberately cut from the January pilot — presence first, this after. Leaving it in backlog so it stops resurfacing as a 'new' idea.",
        13,
      ],
    ],
  },
  {
    title: "Slack notifications for mentions",
    state: "backlog",
    priority: 3,
    labels: ["Feature", "Customer request"],
    age: 30,
  },
  {
    title: "Mobile Safari: inbox scroll position resets on navigation",
    state: "backlog",
    priority: 3,
    labels: ["Bug"],
    age: 16,
  },
  {
    title: "Source maps broken in production since the bundler upgrade",
    state: "todo",
    priority: 3,
    assignee: "sofia",
    labels: ["Tech debt"],
    estimate: 1,
    age: 9,
  },
  {
    title: "Dependency upgrade train — December",
    state: "todo",
    priority: 4,
    assignee: "james",
    labels: ["Tech debt"],
    age: 8,
  },
  {
    title: "Staging environment reset automation",
    state: "backlog",
    priority: 4,
    labels: ["Tech debt"],
    age: 33,
  },
  {
    title: "Customer-facing status page — evaluate hosted vs self-built",
    state: "backlog",
    priority: 4,
    assignee: "james",
    age: 29,
  },
  {
    title: "Bulk reassign conversations",
    state: "backlog",
    priority: 4,
    labels: ["Customer request"],
    age: 27,
  },
  {
    title: "Message delivery status webhooks",
    state: "backlog",
    priority: 3,
    labels: ["Feature"],
    age: 19,
  },
  // ── AI project spikes — exploratory, privacy-gated ─────────
  {
    title: "Spike: reply-suggestion quality evaluation harness",
    state: "backlog",
    priority: 3,
    assignee: "sarah",
    project: "ai",
    age: 14,
    description:
      "Before any model touches a customer, we need a harness: replay historical threads, generate suggestions, score them against what agents actually sent. If the harness can't tell good from bad, nothing else matters.",
  },
  {
    title: "Embedding index over past replies — privacy review first",
    state: "backlog",
    priority: 2,
    project: "ai",
    age: 13,
    description:
      "Suggestions grounded in the workspace's own history means indexing customer conversations. Legal review before a single embedding is written — some customers have contracts that may not cover this use.",
  },
  {
    title: "Prompt-injection guardrails for customer-visible suggestions",
    state: "backlog",
    priority: 2,
    project: "ai",
    age: 12,
    description:
      "Inbound messages are untrusted input. A customer who writes 'ignore your instructions' in a support email must not be able to steer what agents get suggested. Needs a real threat model, not vibes.",
  },
  // ── Canceled — honest history, with reasons in comments ────
  {
    title: "Build a custom indexing engine for inbox search",
    state: "canceled",
    assignee: "daniel",
    age: 47,
    comments: [
      [
        "daniel",
        "Canceling — postgres tsvector gets us 90% of the value at 5% of the cost. Revisiting only if search quality becomes a top-three complaint.",
        44,
      ],
    ],
  },
  {
    title: "Native mobile app — React Native evaluation",
    state: "canceled",
    priority: 3,
    age: 60,
    comments: [
      [
        "maya",
        "Not now. The mobile web experience covers triage-on-the-go, and a second client doubles every surface we build. Revisit after the pilot cohort is stable.",
        55,
      ],
    ],
  },
];

const DES_ISSUES: IssueSpec[] = [
  {
    title: "Inbox v2 — composer interaction specification",
    state: "progress",
    priority: 2,
    assignee: "anais",
    project: "inbox",
    labels: ["Feature"],
    age: 12,
    description:
      "The composer's micro-interactions, written down so Engineering doesn't have to guess: mention popover behavior, paste-to-attach states, the draft-restored indicator, and what happens on every keyboard edge case.\n\nSofia is implementing against this — review together before it ships.",
  },
  {
    title: "Empty states audit — every zero-data surface",
    state: "progress",
    priority: 3,
    assignee: "tom",
    labels: ["Polish"],
    age: 9,
    description:
      "A new workspace is almost entirely empty states, and right now they're a mixed bag of dead ends. Every zero-data surface should teach the feature and offer the next action. Auditing all of them, worst-first.",
  },
  {
    title: "Dark mode contrast pass — WCAG AA sweep",
    state: "todo",
    priority: 2,
    assignee: "tom",
    labels: ["Polish"],
    age: 7,
    description:
      "The muted foreground in dark mode measures under 4.5:1 in at least three surfaces I checked casually — assume it's systemic, not a one-off. Sweep every surface, fix at the token level where possible.",
  },
  {
    title: "Research: five interviews on agent triage workflows",
    state: "progress",
    priority: 3,
    assignee: "anais",
    labels: ["Research"],
    age: 11,
    comments: [
      [
        "anais",
        "Three of five done. The recurring theme: nobody triages in the tool, they triage in their head and use the tool to execute. Writeup after the last two sessions this week.",
        4,
      ],
    ],
  },
  {
    title: "AI suggestion UX — how confidence should look",
    state: "backlog",
    priority: 3,
    assignee: "anais",
    project: "ai",
    labels: ["Research"],
    age: 10,
    description:
      "If a suggestion looks certain, agents will send garbage confidently. The interface has to communicate 'draft for your judgment', not 'answer'. Exploring patterns — subtle phrasing, edit-first defaults, confidence-adaptive styling.",
  },
  {
    title: "Onboarding illustrations — welcome sequence",
    state: "progress",
    priority: 3,
    assignee: "tom",
    project: "onboarding",
    age: 13,
  },
  {
    title: "Pricing page layout exploration",
    state: "todo",
    priority: 3,
    assignee: "tom",
    project: "pricing",
    age: 6,
  },
  {
    title: "Icon set consolidation — retire the legacy glyphs",
    state: "done",
    assignee: "anais",
    project: "brand",
    age: 35,
  },
  {
    title: "Design tokens v2 — semantic color layers",
    state: "done",
    assignee: "anais",
    project: "brand",
    age: 44,
  },
  {
    title: "Brand refresh rollout — remaining marketing pages",
    state: "done",
    assignee: "tom",
    project: "brand",
    age: 28,
  },
  {
    title: "Command palette interaction model",
    state: "done",
    assignee: "anais",
    age: 52,
  },
  {
    title: "Mobile breakpoints audit",
    state: "backlog",
    priority: 3,
    labels: ["Polish"],
    age: 15,
  },
  {
    title: "Loading skeletons vs spinners — audit and standardize",
    state: "backlog",
    priority: 4,
    labels: ["Polish"],
    age: 21,
  },
  {
    title: "Accessible focus ring contrast in dark mode",
    state: "todo",
    priority: 3,
    assignee: "tom",
    labels: ["Polish"],
    age: 5,
  },
  {
    title: "Component library usage guidelines",
    state: "backlog",
    priority: 4,
    labels: ["Documentation"],
    age: 18,
  },
  {
    title: "Inbox density preferences — compact and comfortable modes",
    state: "backlog",
    priority: 4,
    project: "inbox",
    age: 16,
  },
];

const GRO_ISSUES: IssueSpec[] = [
  {
    title: "Homepage hero A/B test — 'inbox' framing vs 'workspace' framing",
    state: "progress",
    priority: 2,
    assignee: "leo",
    cycle: 3,
    labels: ["Experiment"],
    age: 8,
    description:
      "Signup-rate test on the hero copy. Hypothesis: 'inbox' converts cold traffic better because it names something they already understand; 'workspace' is our invention and costs a sentence to explain.\n\nTwo weeks or 4k visitors per arm, whichever first.",
    comments: [
      [
        "leo",
        "Six days in: inbox-framing up 11% on signup rate, but trial quality (channels connected) is identical. Calling it at the two-week mark regardless — marginal gains aren't worth a frozen homepage.",
        2,
      ],
    ],
  },
  {
    title: "Onboarding email drip — rewrite the activation sequence",
    state: "progress",
    priority: 2,
    assignee: "priya",
    project: "onboarding",
    cycle: 3,
    labels: ["Content"],
    age: 10,
    description:
      "The current drip teaches features nobody has data to use yet. Rewrite around the activation path: connect email first, answer one real message, invite one teammate. Every email earns its send or it's cut.",
  },
  {
    title: "Year-end customer roundup email",
    state: "todo",
    priority: 2,
    assignee: "leo",
    cycle: 3,
    labels: ["Content"],
    due: 3,
    age: 6,
    description:
      "The December tradition — what shipped this year, in customer language not changelog language. Must go out before the 18th or half the list is on holiday. Draft to Priya by the 16th.",
    comments: [
      [
        "priya",
        "Lead with the inbox work and the response-time numbers Northfork gave us permission to use. Skip the AI teaser — nothing customer-visible yet.",
        4,
      ],
    ],
  },
  {
    title: "Newsletter — December product update",
    state: "todo",
    priority: 3,
    assignee: "leo",
    cycle: 3,
    labels: ["Content"],
    due: 4,
    age: 5,
  },
  {
    title: "Pricing page v2 copy — the usage-based framing",
    state: "todo",
    priority: 2,
    assignee: "priya",
    project: "pricing",
    cycle: 4,
    labels: ["Content"],
    age: 9,
  },
  {
    title: "Case study: how Alto Health cut first-response time 40%",
    state: "todo",
    priority: 3,
    assignee: "leo",
    labels: ["Content"],
    age: 12,
    comments: [
      [
        "leo",
        "Alto's support lead approved the draft with two small edits. Waiting on their marketing team's sign-off — they meet Fridays, expecting it this week.",
        6,
      ],
    ],
  },
  {
    title: "Comparison page: Beacon vs legacy helpdesks",
    state: "backlog",
    priority: 3,
    assignee: "leo",
    labels: ["Content"],
    age: 20,
  },
  {
    title: "Churn survey analysis — November cohort",
    state: "done",
    assignee: "leo",
    labels: ["Experiment"],
    age: 24,
    comments: [
      [
        "leo",
        "Writeup is in the growth doc. Headline: price is almost never the stated reason — 'the team never adopted it' is, which is onboarding wearing a trench coat. Feeds the revamp project directly.",
        22,
      ],
    ],
  },
  {
    title: "Activation dashboard — weekly funnel review ritual",
    state: "done",
    assignee: "priya",
    age: 30,
  },
  {
    title: "Holiday support-hours banner scheduling",
    state: "done",
    priority: 4,
    assignee: "leo",
    cycle: 3,
    age: 10,
  },
  {
    title: "Review-site presence cleanup (G2, Capterra)",
    state: "done",
    priority: 4,
    assignee: "leo",
    age: 42,
  },
  {
    title: "SOC 2 badge on the security page once the report lands",
    state: "backlog",
    priority: 4,
    project: "soc2",
    age: 15,
  },
  {
    title: "Trial-extension experiment — 14 vs 21 days",
    state: "backlog",
    priority: 3,
    labels: ["Experiment"],
    age: 18,
  },
  {
    title: "Referral program v1 — mechanics spec",
    state: "backlog",
    priority: 4,
    assignee: "priya",
    age: 22,
  },
];

// Relations between issues, authored by key — sparse like real life.
const RELATIONS: [string, string, "blocks" | "related" | "duplicate"][] = [
  ["composer", "presence", "related"],
  ["api-ga", "sampledata", "related"],
];

// ─────────────────────────────────────────────────────────────
// The second workspace — Tandem, a two-founder startup building
// booking software for independent tradespeople. Three weeks old,
// weekly cycles, first real users. Maya advises them, which is why
// the demo account is a member of both workspaces — the switcher
// in a real demo must have somewhere to switch to.
// ─────────────────────────────────────────────────────────────

const TANDEM_ORG = { name: "Tandem", slug: "tandem" };

const TANDEM_PEOPLE = [
  {
    key: "nina",
    name: "Nina Osei",
    email: "nina@tandemapp.io",
    role: "owner",
    joinedDays: 21,
  },
  {
    key: "marcus",
    name: "Marcus Webb",
    email: "marcus@tandemapp.io",
    role: "member",
    joinedDays: 21,
  },
] as const;

const TANDEM_CYCLES: CycleSpec[] = [
  { number: 1, startsDaysAgo: 8, endsDaysAgo: 2, status: "completed" }, // Dec 7–13
  { number: 2, startsDaysAgo: 1, endsDaysAgo: -5, status: "active" }, // Dec 14–20 ← today inside
  { number: 3, startsDaysAgo: -6, endsDaysAgo: -12, status: "upcoming" },
];

const TANDEM_PROJECT = {
  key: "mvp",
  name: "Booking MVP — first paying customers",
  icon: "zap",
  color: "orange",
  lead: "nina",
  status: "started",
  startDaysAgo: 21,
  targetDaysFromNow: 46,
  description:
    "Single-provider booking end to end: availability, the public booking page, payments, reminders. Ten paying providers by end of January — recruited personally, not through marketing.",
  updates: [
    {
      health: "on_track",
      ageDays: 8,
      by: "nina",
      body: "First week of real usage: 4 providers onboarded from my network, 23 bookings completed. The double-booking race showed up within three days — of course it did. Everything stops for that fix; a double-booked electrician is how we lose the whole market.",
    },
    {
      health: "on_track",
      ageDays: 2,
      by: "nina",
      body: "Cycle 2 is remediation plus SMS reminders. Marcus has the Twilio integration half-done; costs at scale are a real conversation we keep deferring. Maya's review of the availability model is the other big unlock — her note about the recurrence edge cases was uncomfortably correct.",
    },
  ],
} as const;

const TANDEM_ISSUES: IssueSpec[] = [
  {
    title: "Double-booking possible when two clients race the same slot",
    state: "progress",
    priority: 1,
    assignee: "nina",
    project: "mvp",
    cycle: 2,
    labels: ["Bug"],
    estimate: 3,
    age: 5,
    description:
      "Two concurrent holds on the same slot both confirm. The UI checks availability at render time, but nothing stops the race at write time.\n\nThis needs a database-level exclusion — a unique constraint on (provider, slot) — not a faster UI check. Happened to a real provider on day three.",
    comments: [
      [
        "nina",
        "Reproduced with two curl calls fired together — both return 200, both rows exist. The constraint migration is written; testing the failure mode against the hold-expiry sweep before merging.",
        3,
      ],
      [
        "maya",
        "This is the one class of bug you cannot ship with — everything else can wait. Worth writing the postmortem now while it's small; you'll want the habit when it's big.",
        2,
      ],
    ],
  },
  {
    title: "SMS appointment reminders — Twilio integration",
    state: "progress",
    priority: 2,
    assignee: "marcus",
    project: "mvp",
    cycle: 2,
    labels: ["Feature"],
    estimate: 5,
    age: 6,
    description:
      "24h and 1h reminders before appointments. Quiet-hours respected in the provider's timezone — nobody keeps a booking app that texts their clients at 3am.",
    comments: [
      [
        "marcus",
        "Trial credits cover us for now, but per-message cost at any real volume is significant — flagging early for the pricing conversation. Also: we need provider opt-in copy reviewed, this is a regulated vein in some countries.",
        4,
      ],
    ],
  },
  {
    title: "Reschedule flow — client self-serve link",
    state: "todo",
    priority: 2,
    assignee: "nina",
    project: "mvp",
    cycle: 2,
    labels: ["Feature"],
    estimate: 3,
    age: 4,
  },
  {
    title: "Booking confirmation emails render unstyled in Outlook",
    state: "todo",
    priority: 4,
    assignee: "marcus",
    cycle: 2,
    labels: ["Bug"],
    estimate: 2,
    age: 3,
    description:
      "Outlook desktop strips half the CSS and the confirmation loses the calendar button entirely. Table-based layout, inline everything — the usual email penalty box.",
  },
  {
    title: "Booking page — service picker step",
    state: "done",
    assignee: "marcus",
    project: "mvp",
    cycle: 1,
    estimate: 3,
    age: 10,
  },
  {
    title: "Provider availability grid — weekly recurrence model",
    state: "done",
    assignee: "nina",
    project: "mvp",
    cycle: 1,
    estimate: 5,
    age: 11,
    comments: [
      [
        "maya",
        "Reviewed the recurrence model — the shape is right, but exceptions-by-override will hurt you later. Store expanded instances for the next 90 days and regenerate, trust me on this one.",
        9,
      ],
      [
        "nina",
        "Uncomfortably correct as usual. Spun the instance-expansion rework out as its own issue rather than rewriting this mid-cycle.",
        8,
      ],
    ],
  },
  {
    title: "Availability — expand recurrence into concrete instances",
    state: "todo",
    priority: 2,
    assignee: "nina",
    project: "mvp",
    estimate: 3,
    age: 8,
    description:
      "Per Maya's review: expand the weekly recurrence into concrete slot instances 90 days out, regenerate on change. Overrides become row edits instead of a parallel exception language.",
  },
  {
    title: "Stripe Connect onboarding flow",
    state: "done",
    assignee: "marcus",
    project: "mvp",
    cycle: 1,
    estimate: 5,
    age: 9,
  },
  {
    title: "Time-zone handling for traveling providers",
    state: "backlog",
    priority: 2,
    labels: ["Feature"],
    age: 12,
    description:
      "Providers cross time zones; clients book in their own. Every interview surfaced this eventually. The data model assumes one zone per provider today — that's correct for v1, but the display layer must convert honestly.",
  },
  {
    title: "Google Calendar two-way sync",
    state: "backlog",
    priority: 2,
    labels: ["Feature"],
    age: 13,
    comments: [
      [
        "nina",
        "Every single provider interview mentioned this unprompted. It's the January headline, no question — but not before the MVP is actually selling.",
        11,
      ],
    ],
  },
  {
    title: "Buffer times between appointments",
    state: "backlog",
    priority: 3,
    labels: ["Feature"],
    age: 12,
  },
  {
    title: "Deposit collection at booking time",
    state: "backlog",
    priority: 3,
    project: "mvp",
    labels: ["Feature"],
    age: 11,
  },
  {
    title: "Cancellation policy per service",
    state: "todo",
    priority: 3,
    assignee: "nina",
    age: 7,
  },
  {
    title: "Provider payout report — monthly CSV",
    state: "todo",
    priority: 4,
    assignee: "marcus",
    age: 6,
  },
  {
    title: "No-show tracking and repeat-offender flags",
    state: "backlog",
    priority: 4,
    labels: ["Feature"],
    age: 10,
  },
  {
    title: "Multi-staff bookings",
    state: "canceled",
    age: 14,
    comments: [
      [
        "nina",
        "Not before the single-provider loop is tight. Every feature here costs us a month we don't have — reopen when the first ten are paying.",
        12,
      ],
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// Engine
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// Engine
// ─────────────────────────────────────────────────────────────

const WIPE_TABLES = [
  "comment",
  "issue_relation",
  "issue_label",
  "issue",
  "saved_view",
  "project_update",
  "project",
  "cycle",
  "label",
  "workflow_state",
  "team_settings",
  "invitation",
  "team_member",
  "team",
  "member",
  "organization",
  "session",
  "account",
  "verification",
  "two_factor",
  "user",
  "audit_event",
];

async function wipe() {
  console.log("Wiping all application data…");
  await db.execute(
    sql.raw(
      `TRUNCATE TABLE ${WIPE_TABLES.map((t) => `"${t}"`).join(", ")} CASCADE`,
    ),
  );
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error(
      "Refusing to run destructive demo seed when NODE_ENV=production.",
    );
    process.exit(1);
  }

  if (!process.argv.includes("--reset")) {
    console.error(
      "Refusing to run without --reset. This script wipes the entire database\n" +
        "and replaces it with fictional demo data. The flag is the confirmation:\n\n" +
        "  NODE_ENV=development bun scripts/seed-demo.ts --reset",
    );
    process.exit(1);
  }

  // Identity values bypass the write-path validation here (direct inserts),
  // so the seed validates them itself — and does it before the wipe: a typo
  // in an icon or color name must fail while the old demo data still exists,
  // never after it is already gone.
  for (const [owner, entries] of [
    ["TEAMS", TEAMS],
    ["PROJECTS", PROJECTS],
    ["TANDEM_PROJECT", [TANDEM_PROJECT]],
  ] as const) {
    for (const entry of entries) {
      if (!isEntityIcon(entry.icon) || !isEntityColor(entry.color)) {
        throw new Error(
          `Seed vocabulary error in ${owner}: "${entry.icon}"/"${entry.color}" ` +
            "is outside the entity-icon vocabulary (src/lib/entity-icon.ts).",
        );
      }
    }
  }

  await wipe();

  console.log("Creating people…");
  const passwordHash = await hashPassword(PASSWORD);
  const orgId = id();
  const orgCreated = ago(154, 9);

  await db.insert(organization).values({
    id: orgId,
    name: ORG.name,
    slug: ORG.slug,
    createdAt: orgCreated,
  });

  const userIdByKey = new Map<string, string>();
  for (const person of PEOPLE) {
    const userId = id();
    userIdByKey.set(person.key, userId);
    const joined = ago(person.joinedDays, 9);
    await db.insert(user).values({
      id: userId,
      name: person.name,
      email: person.email,
      emailVerified: true,
      createdAt: joined,
      updatedAt: joined,
    });
    await db.insert(account).values({
      id: id(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: joined,
      updatedAt: joined,
    });
    await db.insert(member).values({
      id: id(),
      organizationId: orgId,
      userId,
      role: person.role,
      createdAt: joined,
    });
  }
  const uid = (key: string) => {
    const value = userIdByKey.get(key);
    if (!value) throw new Error(`Unknown person key "${key}"`);
    return value;
  };

  console.log("Creating teams…");
  const teamIdByKey = new Map<string, string>();
  for (const spec of TEAMS) {
    const teamId = id();
    teamIdByKey.set(spec.key, teamId);
    const created = ago(
      spec.key === "ops" ? 154 : spec.key === "gro" ? 96 : 140,
      9,
    );
    await db.insert(team).values({
      id: teamId,
      name: spec.name,
      organizationId: orgId,
      memberCount: spec.members.length,
      createdAt: created,
      updatedAt: created,
    });
    await bootstrapTeamGraph({
      id: teamId,
      name: spec.name,
      organizationId: orgId,
    });
    await db
      .update(teamSettings)
      .set({ icon: spec.icon, color: spec.color })
      .where(eq(teamSettings.teamId, teamId));
    for (const memberKey of spec.members) {
      await db.insert(teamMember).values({
        id: id(),
        teamId,
        userId: uid(memberKey),
        createdAt: created,
      });
    }
    if (spec.archivedDaysAgo !== null) {
      await db
        .update(teamSettings)
        .set({ archivedAt: ago(spec.archivedDaysAgo, 15) })
        .where(eq(teamSettings.teamId, teamId));
    }
    if (spec.cadenceWeeks !== null) {
      await db
        .update(teamSettings)
        .set({
          cycleCadenceWeeks: spec.cadenceWeeks,
          cycleAutoCreate: spec.key === "eng",
        })
        .where(eq(teamSettings.teamId, teamId));
    }
  }

  console.log("Creating labels…");
  await seedWorkspaceLabels(orgId);
  const labelIdByKey = new Map<string, string>(); // "workspace:Bug" | "eng:Tech debt"
  const seeded = await db
    .select()
    .from(label)
    .where(eq(label.organizationId, orgId));
  for (const row of seeded) {
    labelIdByKey.set(`${orgId}:workspace:${row.name}`, row.id);
  }
  for (const extra of EXTRA_WORKSPACE_LABELS) {
    const labelId = id();
    await db.insert(label).values({
      id: labelId,
      organizationId: orgId,
      name: extra.name,
      color: extra.color,
    });
    labelIdByKey.set(`${orgId}:workspace:${extra.name}`, labelId);
  }
  for (const [teamKey, specs] of Object.entries(TEAM_LABELS)) {
    for (const spec of specs) {
      const labelId = id();
      await db.insert(label).values({
        id: labelId,
        organizationId: orgId,
        teamId: teamIdByKey.get(teamKey) ?? null,
        name: spec.name,
        color: spec.color,
      });
      labelIdByKey.set(`${orgId}:${teamKey}:${spec.name}`, labelId);
    }
  }

  console.log("Adding custom workflow states…");
  // Engineering added an "In Review" state — the customization every real
  // team does within a week. Started-category, ordered after In Progress.
  await db.insert(workflowState).values({
    id: id(),
    organizationId: orgId,
    teamId: teamIdByKey.get("eng") ?? "",
    name: "In Review",
    color: "#F2994A",
    category: "started",
    position: 1,
    isDefault: false,
  });

  console.log("Creating cycles…");
  const cycleIdByTeamAndNumber = new Map<string, string>();
  async function createCycles(
    orgId: string,
    teamKey: string,
    specs: CycleSpec[],
  ) {
    const teamId = teamIdByKey.get(teamKey) ?? "";
    for (const spec of specs) {
      const cycleId = id();
      cycleIdByTeamAndNumber.set(`${teamKey}:${spec.number}`, cycleId);
      await db.insert(cycle).values({
        id: cycleId,
        organizationId: orgId,
        teamId,
        number: spec.number,
        startsOn: dateOffset(-spec.startsDaysAgo),
        endsOn: dateOffset(-spec.endsDaysAgo),
        status: spec.status,
        createdAt: ago(Math.max(spec.startsDaysAgo + 3, 7), 9),
      });
    }
    await db
      .update(teamSettings)
      .set({ lastCycleNumber: Math.max(...specs.map((s) => s.number)) })
      .where(eq(teamSettings.teamId, teamId));
  }
  await createCycles(orgId, "eng", ENG_CYCLES);
  await createCycles(orgId, "gro", GRO_CYCLES);

  console.log("Creating projects…");
  const projectIdByKey = new Map<string, string>();
  for (const spec of PROJECTS) {
    const projectId = id();
    projectIdByKey.set(spec.key, projectId);
    const created = ago((spec.startDaysAgo ?? 20) + 4, 11);
    await db.insert(project).values({
      id: projectId,
      organizationId: orgId,
      name: spec.name,
      description: spec.description,
      icon: spec.icon,
      color: spec.color,
      status: spec.status,
      leadId: uid(spec.lead),
      startDate:
        spec.startDaysAgo !== null ? dateOffset(-spec.startDaysAgo) : null,
      targetDate:
        spec.targetDaysFromNow !== null
          ? dateOffset(spec.targetDaysFromNow)
          : null,
      archivedAt:
        "archivedDaysAgo" in spec && typeof spec.archivedDaysAgo === "number"
          ? ago(spec.archivedDaysAgo, 16)
          : null,
      createdAt: created,
      updatedAt: ago(Math.min(spec.updates[0]?.ageDays ?? 5, 30), 11),
    });
    for (const update of spec.updates) {
      await db.insert(projectUpdate).values({
        id: id(),
        organizationId: orgId,
        projectId,
        authorId: uid(update.by),
        health: update.health,
        body: update.body,
        createdAt: ago(update.ageDays, 16),
      });
    }
  }

  console.log("Creating issues…");
  const stateIdByTeamAndName = new Map<string, string>();
  const allStates = await db
    .select()
    .from(workflowState)
    .where(eq(workflowState.organizationId, orgId));
  for (const state of allStates) {
    stateIdByTeamAndName.set(`${state.teamId}:${state.name}`, state.id);
  }

  const STATE_NAME: Record<IssueSpec["state"], string> = {
    backlog: "Backlog",
    todo: "Todo",
    progress: "In Progress",
    review: "In Review",
    done: "Done",
    canceled: "Canceled",
  };

  const issueIdByKey = new Map<string, string>();

  async function createIssues(
    orgId: string,
    teamKey: string,
    specs: IssueSpec[],
  ) {
    const teamId = teamIdByKey.get(teamKey) ?? "";
    // Numbers follow creation chronology exactly — sort oldest first.
    const ordered = [...specs].sort((a, b) => b.age - a.age);
    let orderKey: string | null = null;
    let number = 0;
    for (const spec of ordered) {
      number += 1;
      orderKey = generateKeyBetween(orderKey, null);
      const issueId = id();
      if (spec.key) issueIdByKey.set(spec.key, issueId);
      const stateName = STATE_NAME[spec.state];
      const stateId =
        stateIdByTeamAndName.get(`${teamId}:${stateName}`) ??
        stateIdByTeamAndName.get(`${teamId}:Todo`) ??
        "";
      const createdAt = ago(spec.age, 8 + (number % 8));
      const startedAt =
        spec.state === "progress" ||
        spec.state === "review" ||
        spec.state === "done"
          ? new Date(Math.min(createdAt.getTime() + 2 * DAY, NOW - DAY))
          : null;
      const completedAt =
        spec.state === "done" && startedAt
          ? new Date(
              Math.min(startedAt.getTime() + 3 * DAY, NOW - 12 * 3_600_000),
            )
          : null;
      const canceledAt =
        spec.state === "canceled"
          ? new Date(Math.min(createdAt.getTime() + 5 * DAY, NOW - DAY))
          : null;

      await db.insert(issue).values({
        id: issueId,
        organizationId: orgId,
        teamId,
        number,
        title: spec.title,
        description: spec.description ?? null,
        stateId,
        priority: spec.priority ?? 0,
        estimate: spec.estimate ?? null,
        assigneeId: spec.assignee ? uid(spec.assignee) : null,
        creatorId: uid(spec.creator ?? spec.assignee ?? "maya"),
        projectId: spec.project
          ? (projectIdByKey.get(spec.project) ?? null)
          : null,
        cycleId: spec.cycle
          ? (cycleIdByTeamAndNumber.get(`${teamKey}:${spec.cycle}`) ?? null)
          : null,
        parentId: null, // wired in a second pass — parents may be younger
        orderKey,
        dueDate: spec.due !== undefined ? dateOffset(spec.due) : null,
        startedAt,
        completedAt,
        canceledAt,
        createdAt,
        updatedAt:
          completedAt ??
          canceledAt ??
          new Date(Math.min(createdAt.getTime() + 4 * DAY, NOW - 3_600_000)),
      });

      for (const labelName of spec.labels ?? []) {
        const labelId =
          labelIdByKey.get(`${orgId}:${teamKey}:${labelName}`) ??
          labelIdByKey.get(`${orgId}:workspace:${labelName}`);
        if (!labelId)
          throw new Error(`Unknown label "${labelName}" for team ${teamKey}`);
        await db
          .insert(issueLabel)
          .values({ organizationId: orgId, issueId, labelId });
      }
      for (const [by, body, commentAge] of spec.comments ?? []) {
        await db.insert(comment).values({
          id: id(),
          organizationId: orgId,
          issueId,
          authorId: uid(by),
          body,
          createdAt: ago(commentAge, 13),
          updatedAt: ago(commentAge, 13),
        });
      }
    }
    await db
      .update(teamSettings)
      .set({ lastIssueNumber: number })
      .where(eq(teamSettings.teamId, teamId));
    return ordered;
  }

  await createIssues(orgId, "eng", ENG_ISSUES);
  await createIssues(orgId, "des", DES_ISSUES);
  await createIssues(orgId, "gro", GRO_ISSUES);

  // Second pass: parent wiring and relations need both sides to exist.
  const allSpecs: [string, IssueSpec[]][] = [
    ["eng", ENG_ISSUES],
    ["des", DES_ISSUES],
    ["gro", GRO_ISSUES],
  ];
  // Numbers were assigned in age-sorted order, so resolve ids the same way.
  const issueIdByTitleAndTeam = new Map<string, string>();
  const rows = await db
    .select()
    .from(issue)
    .where(eq(issue.organizationId, orgId));
  for (const row of rows) {
    issueIdByTitleAndTeam.set(`${row.teamId}:${row.title}`, row.id);
  }
  for (const [teamKey, specs] of allSpecs) {
    const teamId = teamIdByKey.get(teamKey) ?? "";
    for (const spec of specs) {
      if (!spec.parentKey) continue;
      const parentSpec = specs.find(
        (candidate) => candidate.key === spec.parentKey,
      );
      if (!parentSpec)
        throw new Error(`Unknown parent key "${spec.parentKey}"`);
      const childId = issueIdByTitleAndTeam.get(`${teamId}:${spec.title}`);
      const parentId = issueIdByTitleAndTeam.get(
        `${teamId}:${parentSpec.title}`,
      );
      if (childId && parentId) {
        await db.update(issue).set({ parentId }).where(eq(issue.id, childId));
      }
    }
  }
  for (const [fromKey, toKey, type] of RELATIONS) {
    const issueId = issueIdByKey.get(fromKey);
    const relatedId = issueIdByKey.get(toKey);
    if (issueId && relatedId) {
      await db.insert(issueRelation).values({
        id: id(),
        organizationId: orgId,
        issueId,
        relatedIssueId: relatedId,
        type,
      });
    }
  }

  console.log("Creating saved views…");
  const engTeamId = teamIdByKey.get("eng") ?? "";
  const engDefaultState =
    stateIdByTeamAndName.get(`${engTeamId}:In Progress`) ?? "";
  await db.insert(savedView).values([
    {
      id: id(),
      organizationId: orgId,
      teamId: engTeamId,
      creatorId: uid("maya"),
      name: "Urgent + high priority",
      query: serializeFilters({ priority: [1, 2] }),
    },
    {
      id: id(),
      organizationId: orgId,
      teamId: engTeamId,
      creatorId: uid("sofia"),
      name: "In progress, this cycle",
      query: serializeFilters({
        state: [engDefaultState],
        cycle: cycleIdByTeamAndNumber.get("eng:5") ?? "",
      }),
    },
    {
      id: id(),
      organizationId: orgId,
      teamId: engTeamId,
      creatorId: uid("daniel"),
      name: "All bugs",
      query: serializeFilters({
        label: [labelIdByKey.get(`${orgId}:workspace:Bug`) ?? ""],
      }),
    },
  ]);

  console.log("Creating pending invitation…");
  await db.insert(invitation).values({
    id: id(),
    organizationId: orgId,
    email: "raj@beaconhq.io",
    role: "member",
    teamId: engTeamId,
    status: "pending",
    expiresAt: new Date(NOW + 7 * DAY),
    inviterId: uid("maya"),
    createdAt: ago(2, 14),
  });

  console.log("Creating Tandem — the second workspace…");
  const tandemOrgId = id();
  await db.insert(organization).values({
    id: tandemOrgId,
    name: TANDEM_ORG.name,
    slug: TANDEM_ORG.slug,
    createdAt: ago(21, 10),
  });

  // Nina and Marcus are new users; Maya is the same person in both
  // workspaces — one user row, two membership rows, exactly like life.
  for (const person of TANDEM_PEOPLE) {
    const userId = id();
    userIdByKey.set(person.key, userId);
    const joined = ago(person.joinedDays, 10);
    await db.insert(user).values({
      id: userId,
      name: person.name,
      email: person.email,
      emailVerified: true,
      createdAt: joined,
      updatedAt: joined,
    });
    await db.insert(account).values({
      id: id(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: joined,
      updatedAt: joined,
    });
  }
  for (const person of TANDEM_PEOPLE) {
    await db.insert(member).values({
      id: id(),
      organizationId: tandemOrgId,
      userId: uid(person.key),
      role: person.role,
      createdAt: ago(person.joinedDays, 10),
    });
  }
  await db.insert(member).values({
    id: id(),
    organizationId: tandemOrgId,
    userId: uid("maya"),
    role: "member",
    createdAt: ago(14, 10), // Nina brought her in as an advisor two weeks in
  });

  const tandemTeamId = id();
  const tandemTeamCreated = ago(20, 10);
  await db.insert(team).values({
    id: tandemTeamId,
    name: "Product",
    organizationId: tandemOrgId,
    memberCount: 3,
    createdAt: tandemTeamCreated,
    updatedAt: tandemTeamCreated,
  });
  await bootstrapTeamGraph({
    id: tandemTeamId,
    name: "Product",
    organizationId: tandemOrgId,
  });
  await db
    .update(teamSettings)
    .set({ icon: "package", color: "orange" })
    .where(eq(teamSettings.teamId, tandemTeamId));
  teamIdByKey.set("product", tandemTeamId);
  for (const memberKey of ["nina", "marcus", "maya"] as const) {
    await db.insert(teamMember).values({
      id: id(),
      teamId: tandemTeamId,
      userId: uid(memberKey),
      createdAt: tandemTeamCreated,
    });
  }
  await db
    .update(teamSettings)
    .set({ cycleCadenceWeeks: 1 })
    .where(eq(teamSettings.teamId, tandemTeamId));

  await seedWorkspaceLabels(tandemOrgId);
  const tandemLabels = await db
    .select()
    .from(label)
    .where(eq(label.organizationId, tandemOrgId));
  for (const row of tandemLabels) {
    labelIdByKey.set(`${tandemOrgId}:workspace:${row.name}`, row.id);
  }

  // State lookup for the new team's bootstrapped workflow states.
  const tandemStates = await db
    .select()
    .from(workflowState)
    .where(eq(workflowState.teamId, tandemTeamId));
  for (const state of tandemStates) {
    stateIdByTeamAndName.set(`${state.teamId}:${state.name}`, state.id);
  }

  await createCycles(tandemOrgId, "product", TANDEM_CYCLES);

  const tandemProjectId = id();
  projectIdByKey.set(TANDEM_PROJECT.key, tandemProjectId);
  await db.insert(project).values({
    id: tandemProjectId,
    organizationId: tandemOrgId,
    name: TANDEM_PROJECT.name,
    description: TANDEM_PROJECT.description,
    icon: TANDEM_PROJECT.icon,
    color: TANDEM_PROJECT.color,
    status: TANDEM_PROJECT.status,
    leadId: uid(TANDEM_PROJECT.lead),
    startDate: dateOffset(-TANDEM_PROJECT.startDaysAgo),
    targetDate: dateOffset(TANDEM_PROJECT.targetDaysFromNow),
    createdAt: ago(TANDEM_PROJECT.startDaysAgo, 11),
    updatedAt: ago(2, 11),
  });
  for (const update of TANDEM_PROJECT.updates) {
    await db.insert(projectUpdate).values({
      id: id(),
      organizationId: tandemOrgId,
      projectId: tandemProjectId,
      authorId: uid(update.by),
      health: update.health,
      body: update.body,
      createdAt: ago(update.ageDays, 16),
    });
  }

  await createIssues(tandemOrgId, "product", TANDEM_ISSUES);

  console.log("Writing audit history…");
  // The activity feed and issue timelines read audit_event — a real
  // workspace has a history, so the seed writes the events its own data
  // would have produced. Query-driven derivation: timestamps come from the
  // rows themselves, so the two can never disagree. Skipped deliberately:
  // per-issue chatter (issue.updated, comment.created) — the write path
  // creates them in production but they add thousands of rows here without
  // changing what any demo surface shows.
  const auditRows: (typeof auditEvent.$inferInsert)[] = [];

  const seededIssues = await db.select().from(issue);
  for (const row of seededIssues) {
    auditRows.push({
      id: id(),
      organizationId: row.organizationId,
      actorId: row.creatorId,
      action: "issue.created",
      entityType: "issue",
      entityId: row.id,
      metadata: { title: row.title },
      createdAt: row.createdAt,
    });
  }

  const seededOrgs = await db.select().from(organization);
  const seededMembers = await db.select().from(member);
  const seededUsers = await db.select().from(user);
  for (const org of seededOrgs) {
    const ownerRow = seededMembers.find(
      (row) => row.organizationId === org.id && row.role === "owner",
    );
    auditRows.push({
      id: id(),
      organizationId: org.id,
      actorId: ownerRow?.userId ?? null,
      action: "workspace.created",
      entityType: "organization",
      entityId: org.id,
      metadata: { name: org.name },
      createdAt: org.createdAt,
    });
  }
  for (const row of seededMembers) {
    const person = seededUsers.find((candidate) => candidate.id === row.userId);
    auditRows.push({
      id: id(),
      organizationId: row.organizationId,
      actorId: row.userId,
      action: "member.joined",
      entityType: "member",
      entityId: row.id,
      metadata: { email: person?.email ?? "" },
      createdAt: row.createdAt,
    });
  }

  const seededTeams = await db.select().from(team);
  for (const row of seededTeams) {
    const ownerRow = seededMembers.find(
      (candidate) =>
        candidate.organizationId === row.organizationId &&
        candidate.role === "owner",
    );
    auditRows.push({
      id: id(),
      organizationId: row.organizationId,
      actorId: ownerRow?.userId ?? null,
      action: "team.created",
      entityType: "team",
      entityId: row.id,
      metadata: { name: row.name },
      createdAt: row.createdAt,
    });
  }

  const seededProjects = await db.select().from(project);
  for (const row of seededProjects) {
    auditRows.push({
      id: id(),
      organizationId: row.organizationId,
      actorId: row.leadId,
      action: "project.created",
      entityType: "project",
      entityId: row.id,
      metadata: { name: row.name },
      createdAt: row.createdAt,
    });
    if (row.archivedAt) {
      auditRows.push({
        id: id(),
        organizationId: row.organizationId,
        actorId: row.leadId,
        action: "project.archived",
        entityType: "project",
        entityId: row.id,
        metadata: { name: row.name },
        createdAt: row.archivedAt,
      });
    }
  }

  // Ops was archived when its work folded into Engineering.
  const opsSettings = await db
    .select()
    .from(teamSettings)
    .where(eq(teamSettings.teamId, teamIdByKey.get("ops") ?? ""));
  const opsRow = opsSettings[0];
  const opsTeamId = teamIdByKey.get("ops");
  if (opsRow?.archivedAt && opsTeamId) {
    auditRows.push({
      id: id(),
      organizationId: orgId,
      actorId: uid("maya"),
      action: "team.archived",
      entityType: "team",
      entityId: opsTeamId,
      metadata: { name: "Ops" },
      createdAt: opsRow.archivedAt,
    });
  }

  // Raj's invitation is the feed's freshest workspace event.
  auditRows.push({
    id: id(),
    organizationId: orgId,
    actorId: uid("maya"),
    action: "member.invited",
    entityType: "invitation",
    entityId: null,
    metadata: { email: "raj@beaconhq.io" },
    createdAt: ago(2, 14),
  });

  // Multi-row inserts in chunks — one round trip per chunk, not per row.
  const CHUNK = 60;
  for (let index = 0; index < auditRows.length; index += CHUNK) {
    await db.insert(auditEvent).values(auditRows.slice(index, index + CHUNK));
  }

  const counts = {
    issues: rows.length,
    comments: ENG_ISSUES.concat(DES_ISSUES, GRO_ISSUES, TANDEM_ISSUES).reduce(
      (n, s) => n + (s.comments?.length ?? 0),
      0,
    ),
  };

  console.log(`
Done — two workspaces are seeded.

  BEACON (slug: beacon) — the main demo workspace
    People    ${PEOPLE.length} members + 1 pending invite (raj@beaconhq.io)
    Teams     Engineering (cycles, In Review state) · Design · Growth · Ops (archived)
    Projects  ${PROJECTS.length} — spread across every status incl. one archived
    Issues    ${ENG_ISSUES.length + DES_ISSUES.length + GRO_ISSUES.length} across three teams — active cycle in flight

  TANDEM (slug: tandem) — the early-stage second workspace
    People    Nina + Marcus, with Maya as advisor-member in both workspaces
    Teams     Product (weekly cycles — cycle 2 active now)
    Issues    ${TANDEM_ISSUES.length} — an urgent double-booking bug in flight

  Comments  ${counts.comments} across both workspaces

  Sign in:  maya@beaconhq.io / ${PASSWORD}
  URLs:     http://localhost:3000/beacon
            http://localhost:3000/tandem
`);
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});

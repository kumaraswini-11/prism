# Prism Product Blueprint

<!-- markdownlint-disable MD025 -->
<!-- MD025 disabled intentionally: this document uses `#` headings as numbered
     chapter markers (a book-chapter structure), not as repeated titles. -->

**Document status:** Foundational product and engineering blueprint  
**Audience:** Product owner, engineers, designers, future contributors, and AI coding agents  
**Purpose:** Single source of truth for what Prism is, what it will include, how it will be built, how the parts connect, and how work should be phased.

> This document is intentionally comprehensive. It is not a commitment to build everything at once. It defines the complete target product, then sequences that target into production-quality phases. The non-AI core comes first. AI and MCP-related capabilities are optional expansion layers after the core system is stable.

---

## Table of contents

1. Executive thesis
2. Product positioning and principles
3. Users and personas
4. Product scope and non-goals
5. Correct domain model
6. Complete target feature inventory
7. Feature interconnection model
8. Technical architecture
9. Data model blueprint
10. Route and navigation blueprint
11. Security, privacy, and enterprise architecture
12. UI/UX and design-system blueprint
13. Testing, quality, observability, and operations
14. Implementation roadmap
15. Optional AI expansion blueprint
16. Future MCP and external AI-tool interoperability
17. Long-term ideas and expansion parking lot
18. Key architectural decisions and defaults
19. Blueprint audit and gap analysis
20. Immediate next implementation slice

---

# 1. Executive thesis

Prism should not be a shallow clone of Jira, Linear, Asana, ClickUp, or GitHub Projects. It should become a serious production-grade work execution platform.

The product thesis is:

> **Prism is a fast, secure, multi-tenant work execution system that helps teams capture work, triage it, understand it, plan it, execute it, collaborate around it, ship it, and learn from it.**

The core product loop is:

```txt
Capture → Triage → Understand → Plan → Execute → Collaborate → Ship → Measure → Learn → Improve
```

Every feature must strengthen this loop. If a feature does not help a team move work through this loop, it should not enter the core product.

The long-term differentiation is:

```txt
Excellent core work management
+ enterprise-grade trust and permissions
+ fast and polished UX
+ developer-friendly integrations
+ optional AI/agentic capabilities after the core is stable
```

AI must not become a distraction or a dependency of the foundation. The first priority is to build the correct work graph, tenancy model, permission system, user experience, and operational foundation. Once that is strong, AI can become a powerful optional layer on top.

---

# 2. Product positioning and principles

## 2.1 What Prism is

Prism is a multi-tenant SaaS for modern teams that need to plan and execute work.

It should support:

- software engineering teams;
- product teams;
- design teams;
- operations teams;
- agencies and client-service teams;
- cross-functional company initiatives;
- small startups that need simplicity;
- larger organizations that need governance.

## 2.2 What Prism should feel like

Prism should feel:

- fast rather than heavy;
- focused rather than cluttered;
- structured rather than chaotic;
- trustworthy rather than fragile;
- keyboard-friendly rather than mouse-dependent;
- enterprise-ready without looking enterprise-bloated;
- powerful without forcing complexity on small teams.

## 2.3 Competitive baseline

Prism should learn from the strongest parts of existing products:

- **Linear:** speed, opinionated issue execution, triage, cycles, polished UX, focused product shape.
- **Jira:** enterprise workflows, agile reporting, dependencies, extensibility, organizational scale.
- **Asana:** goals, portfolios, workload, forms, cross-functional coordination, reporting.
- **ClickUp:** breadth of features, dashboards, docs, flexible work management, broad customization.
- **GitHub Projects:** developer-native planning, flexible views, custom fields, repository integration.

Prism should not copy any one of them directly. The product should combine their proven ideas into a coherent system of its own.

## 2.4 Product principles

1. **Correctness before cleverness.** Tenant isolation, permissions, data integrity, and reliability are more important than flashy features.
2. **Fast is a feature.** Slow project management software trains users not to trust or use it.
3. **The work graph is the source of truth.** Issues, projects, teams, users, comments, files, integrations, events, and reports are connected.
4. **Progressive disclosure.** Simple for small teams, powerful for advanced teams.
5. **Keyboard-first productivity.** Command palette, shortcuts, quick edit, and fast navigation are core UX, not extras.
6. **Server-side authorization is mandatory.** Hiding UI is not security.
7. **Everything important is auditable.** Human, automation, integration, system, and future AI actions should be distinguishable.
8. **No dead UI.** If a control is visible, it must either work or explain honestly why it is unavailable.
9. **Data outlives interfaces.** The data model must be strong enough to support future views, reports, APIs, and AI use cases.
10. **AI is optional until the core is excellent.** The main product must be useful even with all AI features disabled.

---

# 3. Users and personas

## 3.1 Individual contributor

Examples: engineer, designer, QA analyst, support engineer, data analyst, operations specialist.

Needs:

- clear personal workload;
- fast issue creation and editing;
- understandable priorities;
- comments and mentions;
- low-friction status updates;
- quick navigation;
- visibility into blockers and deadlines.

Primary surfaces:

- My Work;
- Inbox;
- issue detail;
- board/list views;
- command palette.

## 3.2 Team lead or engineering manager

Needs:

- team workload;
- cycle planning;
- stale/blocked/risky work;
- throughput and cycle metrics;
- capacity awareness;
- triage ownership;
- predictable delivery.

Primary surfaces:

- team views;
- cycles;
- triage;
- workload;
- team analytics.

## 3.3 Product manager or project manager

Needs:

- project planning;
- spec breakdown;
- milestone tracking;
- dependencies;
- stakeholder updates;
- roadmap communication;
- scope-change visibility.

Primary surfaces:

- projects;
- roadmap;
- milestones;
- project updates;
- dashboards.

## 3.4 Founder, executive, or leadership user

Needs:

- high-level health;
- progress toward goals;
- risk visibility;
- cross-project portfolio understanding;
- concise updates;
- confidence that execution is aligned with strategy.

Primary surfaces:

- goals;
- initiatives;
- portfolios;
- dashboards;
- project update digests.

## 3.5 Operations, IT, or security administrator

Needs:

- identity and access control;
- SSO/SCIM eventually;
- audit logs;
- session and security controls;
- data export/retention;
- integration governance;
- billing and seat management.

Primary surfaces:

- admin/settings;
- security settings;
- audit log;
- integrations;
- billing.

## 3.6 External stakeholder or client guest

Needs:

- controlled visibility;
- request submission;
- status tracking;
- approvals or comments where allowed;
- no exposure of private internal work.

Primary surfaces:

- forms/intake;
- guest-accessible project/status views;
- invitation acceptance flow.

---

# 4. Product scope and non-goals

## 4.1 Core product scope

Prism is fundamentally a work execution and project-management product.

Core scope includes:

- workspaces/organizations;
- teams;
- members and roles;
- projects;
- issues;
- workflows;
- comments/collaboration;
- notifications;
- planning and cycles;
- triage and intake;
- dashboards/reporting;
- integrations;
- administration and security.

## 4.2 Expansion scope

Expansion scope can include:

- lightweight docs;
- goals/OKRs;
- workload/resource planning;
- forms and request portals;
- public API/webhooks;
- AI assistants and agents;
- MCP interoperability;
- whiteboards;
- advanced enterprise controls.

## 4.3 Explicit non-goals for the initial product

Prism should not initially attempt to replace:

- Slack or Microsoft Teams as a full chat platform;
- Notion as a general-purpose knowledge base;
- Figma/Miro as a full visual whiteboard;
- GitHub/GitLab as source-control hosting;
- CI/CD infrastructure;
- CRM software;
- HR/payroll/resource-management software;
- a full customer-support ticketing platform.

These areas can be integrated with later. Some may become optional modules, but they are not the initial center of the product.

---

# 5. Correct domain model

The most important product architecture decision is the distinction between **team** and **project**.

A weak project-management model is:

```txt
Workspace → Project → Task
```

That model confuses who owns the work with what outcome the work contributes to.

Prism should use:

```txt
Workspace
  → Teams
      → Issues
      → Workflow states
      → Cycles
      → Triage
  → Projects
      → Milestones
      → Issues across one or more teams
  → Goals/Initiatives
      → Projects and measurable outcomes
```

## 5.1 Workspace

A workspace is the customer/tenant boundary.

Examples:

- Acme Inc.
- Northwind Agency
- Prism Internal

A workspace contains:

- members;
- teams;
- projects;
- goals;
- workflow defaults;
- integrations;
- forms;
- automations;
- billing;
- security settings;
- audit logs.

Better Auth organizations should represent workspaces internally.

## 5.2 Team

A team is a persistent group of people that owns execution.

Examples:

- Engineering
- Design
- Platform
- Mobile
- Marketing
- Customer Operations

A team owns:

- workflow states;
- issue numbering;
- backlog;
- triage inbox;
- cycles;
- team-specific settings;
- team-level permissions.

Every workspace should start with one default team so small teams do not experience unnecessary complexity. Larger organizations can add more teams.

## 5.3 Project

A project is an outcome-oriented body of work.

Examples:

- Launch Billing v2
- Redesign Onboarding
- Migrate Infrastructure
- Customer Portal Launch
- Q3 Reliability Program

Projects can span teams. They are not the same thing as teams.

## 5.4 Issue

An issue is the atomic unit of work.

Examples:

- bug;
- feature;
- task;
- chore;
- research;
- incident follow-up;
- support/request item.

An issue belongs primarily to a team because the team owns execution and workflow. It may also be linked to a project, milestone, cycle, goal, initiative, customer request, integration object, or parent issue.

## 5.5 Issue identity and keys

Issue keys should be team-based because team ownership is more stable than project membership.

Examples:

```txt
ENG-123
DES-42
OPS-871
```

Project keys can still exist:

```txt
BILL
ONBOARD
MOBILE
```

But project keys should not be the permanent identity of an issue if the issue can move across projects.

## 5.6 Goals, initiatives, and milestones

- **Goal:** measurable desired outcome.
- **Key result:** measurable component of a goal.
- **Initiative:** strategic container for multiple projects.
- **Project:** coordinated body of work.
- **Milestone:** meaningful point or phase inside a project.
- **Issue:** executable unit of work.
- **Sub-issue:** child breakdown of an issue.

This gives Prism a clean line from strategy to execution:

```txt
Goal → Initiative → Project → Milestone → Issue → Sub-issue
```

---

# 6. Complete target feature inventory

This section defines the full product feature universe. It is organized by product capability, not by implementation order.

## 6.1 Authentication and account identity

### Core authentication

- email/password sign-in;
- email/password sign-up;
- email verification;
- password reset;
- Google OAuth;
- GitHub OAuth;
- account linking across providers;
- active session listing;
- session revocation;
- sign-out across devices where supported.

### Account security expansion

- multi-factor authentication;
- TOTP authenticator apps;
- backup recovery codes;
- passkeys/WebAuthn;
- trusted devices;
- step-up authentication for sensitive operations;
- login/security event history.

### Enterprise identity expansion

- SAML SSO;
- OIDC SSO;
- SCIM provisioning/deprovisioning;
- domain verification;
- domain-restricted joining;
- just-in-time user provisioning;
- organization-enforced MFA/SSO.

### Profile and preferences

- name;
- avatar;
- title/role;
- timezone;
- locale;
- notification preferences;
- theme preference;
- keyboard shortcut reference;
- connected accounts;
- security settings;
- personal access tokens eventually.

## 6.2 Workspace and organization management

### Workspace basics

- create workspace;
- workspace slug;
- workspace display name;
- workspace logo/avatar;
- workspace switching;
- active workspace persistence;
- multiple workspaces per user;
- workspace onboarding;
- workspace settings;
- workspace archival/deletion;
- ownership transfer.

### Membership

- Owner role;
- Admin role;
- Member role;
- Viewer role;
- team-level membership;
- project-level guests eventually;
- external/client guests eventually;
- member deactivation;
- pending invitations;
- resend/revoke invitations;
- email invitations;
- shareable invitation links if explicitly enabled;
- invitation expiry;
- invitation audit events.

### Access-control principles

- server-side object-level authorization on every operation;
- workspace isolation on every query;
- team/project-level visibility controls;
- private teams eventually;
- private projects eventually;
- guest restrictions;
- custom roles as an enterprise expansion.

## 6.3 Team management

- create/edit/archive teams;
- team key such as `ENG`;
- team color/icon;
- team description;
- team membership;
- team leads;
- default team workflow;
- team-specific triage;
- team cycles;
- team templates;
- team analytics;
- private teams eventually;
- team-level notification defaults.

## 6.4 Workflow management

### Default workflow categories

```txt
Triage
Backlog
Todo / Unstarted
In Progress
In Review
Done
Canceled
```

### Custom workflow capabilities

- custom workflow-state names;
- custom colors;
- custom ordering;
- categories independent of display names;
- team-specific workflows;
- default state for new issues;
- completed/canceled semantics;
- transition rules;
- required fields on transition;
- automatic actions on transition.

Examples:

- moving to `In Review` can require an assignee;
- moving to `Done` can require a resolution;
- moving to `Blocked` can require a blocking reason;
- moving to `Released` can require a release version.

## 6.5 Project management

### Project basics

- create/edit/archive projects;
- project key;
- project icon/color;
- project description;
- project owner/lead;
- project members;
- project status;
- project target date range;
- project health;
- project priority;
- project visibility;
- project settings.

### Project organization

- milestones;
- project updates;
- linked goals/initiatives;
- linked issues;
- project files/links;
- project risks;
- project dependencies;
- project activity feed.

### Project health

Project health should eventually combine:

- manual status from project lead;
- completion percentage;
- overdue work;
- blocked dependencies;
- scope growth;
- stalled issues;
- milestone confidence;
- missing updates.

## 6.6 Issue system

The issue system is the heart of Prism.

### Basic issue fields

- team-based issue key;
- title;
- description;
- issue type;
- status;
- priority;
- assignee;
- creator/reporter;
- team;
- project;
- milestone;
- cycle;
- labels;
- start date;
- due date;
- estimate;
- parent issue;
- sub-issues;
- watchers/subscribers;
- attachments;
- external links;
- created/updated/completed/canceled timestamps.

### Priority model

```txt
Urgent
High
Medium
Low
No priority
```

### Initial issue types

```txt
Bug
Feature
Task
Chore
Improvement
Research
Incident
Request
```

Custom issue types can be added later.

### Extended issue metadata

- severity;
- environment;
- affected version;
- resolution;
- blocked reason;
- customer/account;
- source/channel;
- business impact;
- confidence;
- risk;
- target release;
- reproducibility;
- acceptance criteria;
- test notes.

Some fields can be built-in; others can later become custom fields.

### Issue relationships

- parent/child;
- blocks;
- blocked by;
- relates to;
- duplicates;
- duplicated by;
- caused by;
- fixes;
- linked pull request;
- linked branch;
- linked document;
- linked form submission;
- linked customer/request.

### Issue operations

- quick create;
- full create;
- edit;
- inline edit;
- copy;
- duplicate;
- merge;
- split;
- move team;
- move project;
- archive;
- restore;
- delete;
- subscribe/unsubscribe;
- bulk edit;
- bulk assign;
- bulk label;
- bulk move;
- recurring issue creation;
- create from template.

### Description and rich content

- Markdown or structured rich text;
- headings;
- lists;
- checklists;
- code blocks;
- tables;
- mentions;
- issue/project references;
- attachments;
- embeds;
- version history;
- sanitized rendering only.

Raw untrusted HTML must never be rendered.

## 6.7 Comments and collaboration

### Comments

- threaded comments;
- rich text;
- mentions;
- reactions;
- attachments;
- edit history;
- permalinks;
- resolve/unresolve threads;
- pinned comments;
- internal-only comments eventually.

### Mentions and subscriptions

- mention users;
- mention teams carefully;
- automatic subscription for creators/assignees/commenters;
- manual watchers;
- per-issue mute;
- notification preference awareness.

### Activity feed

Track meaningful events:

- created;
- status changed;
- priority changed;
- assignment changed;
- project changed;
- labels changed;
- due date changed;
- comment added;
- attachment added;
- automation executed;
- integration updated;
- future AI/agent action performed.

### Project updates

- periodic project status updates;
- health selection;
- progress narrative;
- blockers;
- next steps;
- audience-specific update distribution;
- update history.

## 6.8 Files and attachments

- file upload;
- image upload;
- paste screenshot;
- drag-and-drop;
- preview images;
- file list;
- external links;
- file versioning eventually.

Production requirements:

- use object storage;
- validate file type and size;
- permission-aware signed URLs;
- do not store base64 assets in relational rows;
- define deletion and retention behavior;
- malware scanning for enterprise later.

## 6.9 Views and visualization

Views are lenses over the same work graph.

### List/table view

- high-density rows;
- inline editing;
- grouping;
- sorting;
- column visibility;
- column ordering eventually;
- virtualization for large datasets;
- saved filters;
- sub-issue progress display.

### Board/Kanban view

- group by status initially;
- later group by assignee, priority, label, cycle, or custom select;
- drag-and-drop;
- keyboard reordering alternative;
- fractional ordering;
- visible card metadata;
- compact/comfortable density modes.

### Calendar view

- due dates;
- start/end dates;
- milestones;
- cycles;
- personal assignments;
- drag-to-reschedule eventually.

### Timeline/roadmap view

- projects and milestones over time;
- dependency visualization;
- drag date ranges eventually;
- week/month/quarter/year zoom;
- progress and health overlays.

### Backlog view

- ranked ordering;
- refinement mode;
- cycle assignment;
- unestimated/unassigned/stale indicators;
- bulk operations.

### My Work

- assigned to me;
- created by me;
- subscribed by me;
- due soon;
- overdue;
- blocked;
- mentions/review requests.

### Inbox

- mentions;
- assignments;
- comments/replies;
- review requests;
- automation notifications;
- project updates;
- integration events;
- approval requests in the future.

### Workload view

- work per assignee;
- estimates per assignee;
- overdue load;
- cycle allocation;
- capacity planning expansion later.

### Saved views

- personal saved views;
- team shared views;
- workspace shared views;
- default views;
- shareable URL state;
- duplicate/rename/delete saved views.

## 6.10 Filters, search, and command palette

### Filtering

Filter by:

- status;
- priority;
- assignee;
- creator;
- project;
- milestone;
- cycle;
- label;
- due date;
- created date;
- updated date;
- issue type;
- parent/sub-issue state;
- blocked state;
- custom fields eventually.

### Search

- global search across issues/projects/teams/users/comments/docs eventually;
- PostgreSQL full-text search initially;
- semantic/vector search as optional future expansion;
- exact issue-key lookup;
- search result grouping;
- recent searches.

### Command palette

Should support:

- navigation;
- issue creation;
- project creation;
- search;
- switching workspace/team;
- changing issue fields;
- opening settings;
- running commands;
- future AI commands.

### Keyboard shortcuts

Recommended examples:

```txt
C           create issue
Cmd/Ctrl+K  command palette
/           search
G then H    go home
G then I    inbox
G then M    my work
A           assign
S           status
P           priority
L           labels
E           edit
?           shortcut help
```

All shortcuts must be discoverable and must not conflict with accessibility requirements.

## 6.11 Planning and agile execution

### Backlog management

- rank ordering;
- manual prioritization;
- grouping/filtering;
- bulk grooming;
- stale issue detection;
- missing-estimate detection;
- missing-owner detection.

### Cycles/sprints

- recurring cycles;
- configurable duration;
- automatic upcoming cycle creation;
- cycle assignment;
- rollover rules;
- cycle capacity;
- cooldown periods eventually;
- cycle scope tracking;
- cycle review;
- velocity history;
- carryover analysis.

### Triage

A first-class inbox for incoming/unclassified work.

Sources can include:

- manual creation;
- forms;
- integrations;
- customer reports;
- cross-team requests;
- error-monitoring events.

Triage actions:

- accept;
- decline;
- snooze;
- request more information;
- mark duplicate;
- merge;
- assign team;
- assign owner;
- set priority;
- add labels;
- convert type.

### Milestones

- milestone name;
- target date;
- progress;
- linked issues;
- owner;
- status;
- risk notes;
- completion summary.

### Dependencies

- blocking relationships;
- dependency visualization;
- blocked-work warnings;
- dependency-aware roadmap display;
- critical-path analysis in the future.

## 6.12 Forms and work intake

Forms turn external demand into structured work.

### Form builder

- public/private forms;
- custom fields;
- required fields;
- conditional logic eventually;
- form branding;
- file attachment support;
- spam protection;
- authenticated or anonymous submission modes.

### Intake routing

- destination team;
- destination project;
- default labels;
- default priority;
- default assignee rules;
- triage routing;
- SLA-like escalation eventually.

Use cases:

- bug reports;
- feature requests;
- design requests;
- IT requests;
- customer implementation requests;
- incident reports;
- agency/client requests.

## 6.13 Automation engine

Automation should be a first-class system.

### Trigger examples

- issue created;
- issue updated;
- status changed;
- priority changed;
- assignee changed;
- due date approaching;
- issue stale;
- comment added;
- form submitted;
- cycle started/ended;
- integration event received;
- schedule/cron.

### Condition examples

- team/project/label/status/priority/assignee;
- field changed from/to;
- issue age;
- blocked state;
- requester/source;
- custom field value.

### Action examples

- update fields;
- add/remove labels;
- assign user;
- move to team/project;
- post comment;
- create sub-issue;
- notify user/channel;
- change status;
- escalate priority;
- create follow-up issue;
- call webhook.

### Automation governance

- run history;
- failure logs;
- simulation/dry run;
- owner;
- enable/disable;
- rate/execution limits;
- audit events;
- permissions.

## 6.14 Notifications

### Channels

- in-app inbox;
- email;
- browser push eventually;
- Slack/Teams integration later;
- mobile push if mobile apps are built later.

### Notification types

- mention;
- assignment;
- comment reply;
- status change relevant to user;
- due date reminder;
- blocked issue;
- review request;
- automation execution;
- form submission;
- project update;
- security alert.

### Controls

- workspace-level notification preferences;
- team/project preferences;
- mute issue/project;
- digest frequency;
- quiet hours eventually;
- important-only mode eventually.

Notifications must be generated from reliable domain events, not ad hoc side effects.

## 6.15 Reporting, analytics, and dashboards

### Team execution metrics

- open/in-progress/completed counts;
- throughput;
- velocity;
- cycle time;
- lead time;
- backlog age;
- stale work;
- reopened work;
- carryover;
- priority distribution;
- assignee distribution;
- label distribution;
- estimation accuracy.

### Project metrics

- percent complete;
- issue completion trend;
- milestone progress;
- blocked dependency count;
- forecast completion date;
- scope growth;
- health history;
- time in status.

### Agile reports

- burndown;
- burnup;
- cumulative flow;
- control chart;
- cycle report;
- velocity report;
- release progress eventually.

### Custom dashboards

- charts;
- counters;
- tables;
- workload widgets;
- project-health widgets;
- goal widgets;
- shareable dashboards;
- drill-down into source issues.

Dashboards should be actionable, not passive. A user should be able to inspect the underlying work and act on it.

## 6.16 Goals, initiatives, and portfolios

### Goals

- company/team/project goals;
- owner;
- due date;
- visibility;
- health;
- progress mode.

Progress can be:

- manual;
- linked-issue completion;
- linked-project completion;
- numeric key result.

### Key results

- numeric target;
- percentage target;
- boolean milestone;
- automatically updated metrics later.

### Initiatives

- strategic grouping of projects;
- owner;
- timeline;
- health;
- linked goals.

### Portfolios

- leadership-level grouping;
- cross-project visibility;
- health/progress/owner summaries;
- stakeholder sharing.

## 6.17 Templates and standardization

Template types:

- issue templates;
- project templates;
- team templates;
- workflow templates;
- automation templates;
- form templates;
- dashboard templates;
- document templates eventually;
- project update templates.

Examples:

- bug report;
- feature spec;
- incident postmortem;
- product launch;
- sprint/cycle retro;
- customer implementation;
- security review;
- design request.

Templates should support default fields, labels, assignees, projects, workflows, and checklists.

## 6.18 Integrations

### Developer integrations

- GitHub;
- GitLab;
- Bitbucket eventually;
- branch naming from issue keys;
- pull request linking;
- commit linking;
- status automation from PR state;
- deployment status;
- CI failure linking eventually.

### Communication integrations

- Slack;
- Microsoft Teams eventually;
- Discord optionally;
- email intake;
- create issue from message;
- send notifications to channels;
- sync thread context eventually.

### Calendar/productivity integrations

- Google Calendar;
- Outlook Calendar;
- Google Drive;
- Figma links/embeds;
- Loom/video links.

### Support and product-signal integrations

- Sentry;
- Zendesk;
- Intercom;
- HubSpot/Salesforce eventually;
- customer feedback widgets;
- product analytics platforms.

### Automation platform integrations

- Zapier;
- Make;
- n8n;
- generic webhooks.

### Import/export

Import from:

- CSV;
- Jira;
- Linear;
- Asana;
- Trello;
- GitHub Issues.

Export to:

- CSV;
- JSON;
- workspace backup;
- audit export.

## 6.19 Public API and extensibility

### API capabilities

- versioned REST API;
- personal access tokens;
- OAuth apps eventually;
- granular scopes;
- rate limits;
- pagination;
- idempotency keys;
- consistent error semantics;
- tenant-safe authorization.

### API resources

- workspaces;
- teams;
- members;
- projects;
- issues;
- comments;
- labels;
- workflow states;
- cycles;
- forms;
- attachments;
- search;
- automation metadata where appropriate.

### Webhook events

- issue created/updated/deleted;
- issue status changed;
- comment created;
- project updated;
- cycle started/ended;
- form submitted;
- automation executed;
- integration sync completed.

## 6.20 Administration, billing, and enterprise controls

### Admin console

- members/guests;
- roles;
- teams;
- security settings;
- audit logs;
- integrations;
- API tokens;
- webhooks;
- import/export;
- billing/seats;
- retention settings;
- feature/AI settings eventually.

### Billing

Even if billing is not implemented early, the architecture should support:

- plans;
- subscriptions;
- seats;
- usage metering;
- feature entitlements;
- trial states;
- invoice references through Stripe or similar.

### Enterprise readiness

- SSO/SAML/OIDC;
- SCIM;
- custom roles;
- audit export;
- retention policies;
- legal/compliance exports;
- security review documentation;
- data-processing controls;
- optional regional data residency in the long term.

---

# 7. Feature interconnection model

The features are not independent modules. They form one system.

```txt
Identity and membership
  determine what a user can see and do.

Teams and workflows
  determine how issues move and who owns execution.

Issues and relationships
  create the work graph.

Projects, milestones, cycles, goals, and initiatives
  organize work by outcome and time.

Views
  are reusable lenses over the same work graph.

Comments, mentions, updates, and notifications
  keep people synchronized around changes.

Forms and integrations
  bring external demand and events into the work graph.

Automation
  reacts to graph changes using deterministic rules.

Analytics and reporting
  measure the graph over time.

Enterprise governance
  controls how the system is used inside a tenant.

Optional future AI
  reads the permission-filtered graph and writes proposals/actions back into it.
```

The critical implication is that **activity events, audit events, and domain events are foundational infrastructure**. They power:

- activity feeds;
- notifications;
- automation triggers;
- reporting;
- integration sync;
- security auditing;
- future AI context and agent accountability.

---

# 8. Technical architecture

## 8.1 Current baseline

Prism already uses:

- Next.js;
- React;
- TypeScript;
- Bun;
- PostgreSQL/Neon;
- Drizzle ORM;
- Better Auth;
- Resend/react-email;
- Zod;
- Tailwind/shadcn/Base UI-style primitives;
- type-safe environment validation.

This is a strong foundation. The next step is not more UI features. The next step is correct tenancy and domain architecture.

## 8.2 Recommended architecture

```txt
UI components/pages
  ↓
Server Actions or Route Handlers
  ↓
input validation + rate limiting
  ↓
authorization/policy layer
  ↓
server-only Data Access Layer
  ↓
Drizzle/PostgreSQL transactions
  ↓
domain events/audit events
  ↓
notifications/search indexing/automation/integration jobs
```

## 8.3 Rendering and mutation strategy

- Server Components load initial page data.
- Client components are reserved for interactive islands.
- Server Actions are preferred for first-party UI mutations.
- Route Handlers are used for streaming APIs, webhooks, integration callbacks, health checks, and future public API surfaces.
- Every Server Action is treated as a public entry point.
- Every mutation validates input, authenticates, authorizes, executes transactionally, writes audit/activity events, and returns a safe DTO.

## 8.4 Data access layer

A server-only DAL should centralize:

- session resolution;
- active workspace resolution;
- team/project/issue access checks;
- object loading by ID/key/slug;
- safe DTO shaping;
- tenant-scoped queries;
- permission enforcement;
- transaction composition.

Important rule:

> Layout or page-level protection is not enough. Every data access and mutation must independently verify authorization.

## 8.5 Background jobs

A background-job system is required for reliable non-request work.

Use cases:

- email delivery;
- notification fan-out;
- automation execution;
- imports/exports;
- integration sync;
- search indexing;
- audit archival;
- file processing;
- future AI indexing and agents.

A system such as Inngest or Trigger.dev should be evaluated when the first durable background job is needed.

## 8.6 Storage architecture

- PostgreSQL is the system of record.
- Object storage is required for attachments/avatars/files.
- PostgreSQL full-text search is enough initially.
- pgvector is optional later for semantic retrieval/AI features.
- Redis/Upstash can be introduced when distributed rate limiting/cache/job coordination is genuinely needed.

## 8.7 Observability architecture

Production should eventually include:

- structured server logs;
- request IDs/correlation IDs;
- error tracking through Sentry or equivalent;
- performance tracing;
- database query visibility;
- webhook/job failure monitoring;
- product analytics;
- audit event inspection;
- uptime and health checks.

---

# 9. Data model blueprint

This is a target model, not a demand to implement every table immediately.

## 9.1 Identity and tenancy tables

```txt
user
session
account
verification
organization/workspace
member
invitation
team
team_member
```

Optional future tables:

```txt
permission_override
custom_role
group
group_member
```

## 9.2 Planning and work graph tables

```txt
goal
key_result
initiative
project
project_member
milestone
cycle
workflow_state
issue
issue_relation
label
issue_label
custom_field
custom_field_option
custom_field_value
saved_view
template
```

## 9.3 Collaboration tables

```txt
comment
reaction
attachment
document
document_version
project_update
notification
notification_preference
activity_event
audit_event
```

## 9.4 Forms and automation tables

```txt
form
form_field
form_submission
automation_rule
automation_run
recurring_issue_rule
```

## 9.5 Integration/platform tables

```txt
integration_installation
external_account
external_link
webhook_endpoint
webhook_delivery
sync_job
import_job
export_job
api_token
oauth_client
```

## 9.6 Billing/entitlement tables

```txt
plan
subscription
seat_usage
usage_meter
entitlement_override
```

## 9.7 Optional future AI tables

These are not part of the initial core but should not conflict with the architecture:

```txt
ai_agent
ai_agent_run
ai_thread
ai_message
ai_proposal
ai_proposal_action
ai_feedback
ai_usage
embedding/document_embedding
external_ai_connection
mcp_client_connection
```

## 9.8 Critical issue fields

The issue table eventually needs:

```txt
id
workspaceId
teamId
projectId nullable
parentIssueId nullable
issueNumber
key
title
description
type
statusId
priority
assigneeId nullable
creatorId
milestoneId nullable
cycleId nullable
startDate nullable
dueDate nullable
estimate nullable
rank
completedAt nullable
canceledAt nullable
createdAt
updatedAt
archivedAt nullable
deletedAt nullable
```

## 9.9 Critical constraints and indexes

Examples:

```txt
unique(workspaceId, slug)
unique(workspaceId, teamKey)
unique(teamId, issueNumber)
unique(teamId, key)
unique(workspaceId, projectKey)
unique(issueId, labelId)
index(workspaceId, teamId, statusId, rank)
index(workspaceId, projectId, statusId)
index(workspaceId, assigneeId)
index(parentIssueId)
index(dueDate)
index(workspaceId, entityType, entityId, createdAt) for activity
index(workspaceId, createdAt) for audit
```

Application-level invariants include:

- issue team belongs to same workspace as issue;
- project belongs to same workspace as issue;
- assignee is a workspace member;
- status belongs to the correct team/workspace;
- parent/sub-issue relationships do not create invalid cycles;
- labels belong to the same workspace;
- cycle belongs to the correct team/workspace.

## 9.10 Fractional ordering

Board/backlog ordering should use fractional indexing.

Recommended behavior:

- store `rank` as a lexicographically sortable string;
- compute ordering keys server-side;
- moving one card normally updates one row;
- avoid integer-position bulk rewriting;
- support occasional rebalancing if key growth becomes problematic.

The client should submit intent such as:

```txt
issueId
destinationStatusId
beforeIssueId nullable
afterIssueId nullable
```

The server validates the destination and computes the rank.

---

# 10. Route and navigation blueprint

## 10.1 Public and authentication routes

```txt
/
/pricing
/security
/contact
/legal/privacy
/legal/terms

/sign-in
/sign-up
/forgot-password
/reset-password
/verify-email
/accept-invitation/[invitationId]
```

The signed-out root can be marketing. Signed-in users can be redirected to the active workspace.

## 10.2 Personal/global app routes

```txt
/home
/inbox
/my-work
/search
/settings/profile
/settings/security
/settings/notifications
/settings/connected-accounts
/settings/preferences
```

## 10.3 Workspace root routes

```txt
/[workspaceSlug]
/[workspaceSlug]/inbox
/[workspaceSlug]/my-work
/[workspaceSlug]/search
```

The workspace root should be a useful overview, not a dead dashboard.

## 10.4 Team routes

```txt
/[workspaceSlug]/teams
/[workspaceSlug]/teams/[teamKey]
/[workspaceSlug]/teams/[teamKey]/issues
/[workspaceSlug]/teams/[teamKey]/backlog
/[workspaceSlug]/teams/[teamKey]/triage
/[workspaceSlug]/teams/[teamKey]/cycles
/[workspaceSlug]/teams/[teamKey]/cycles/[cycleId]
/[workspaceSlug]/teams/[teamKey]/analytics
/[workspaceSlug]/teams/[teamKey]/settings
```

## 10.5 Project routes

```txt
/[workspaceSlug]/projects
/[workspaceSlug]/projects/[projectKey]
/[workspaceSlug]/projects/[projectKey]/overview
/[workspaceSlug]/projects/[projectKey]/issues
/[workspaceSlug]/projects/[projectKey]/updates
/[workspaceSlug]/projects/[projectKey]/files
/[workspaceSlug]/projects/[projectKey]/settings
```

## 10.6 Issue routes

```txt
/[workspaceSlug]/issues/[issueKey]
```

Issue detail should also support contextual opening as a side panel or modal from board/list views while preserving a canonical deep link.

## 10.7 Alignment and reporting routes

```txt
/[workspaceSlug]/goals
/[workspaceSlug]/goals/[goalId]
/[workspaceSlug]/initiatives
/[workspaceSlug]/initiatives/[initiativeId]
/[workspaceSlug]/roadmap
/[workspaceSlug]/analytics
/[workspaceSlug]/dashboards
/[workspaceSlug]/dashboards/[dashboardId]
/[workspaceSlug]/workload
```

## 10.8 Forms, automation, and operations routes

```txt
/[workspaceSlug]/forms
/[workspaceSlug]/forms/[formId]
/[workspaceSlug]/forms/[formId]/submissions

/[workspaceSlug]/automations
/[workspaceSlug]/automations/[automationId]
/[workspaceSlug]/automations/runs
```

## 10.9 Future AI/agent routes

These are optional future routes, not initial commitments:

```txt
/[workspaceSlug]/ai
/[workspaceSlug]/agents
/[workspaceSlug]/agents/[agentId]
/[workspaceSlug]/agents/runs
/[workspaceSlug]/ai/proposals
```

## 10.10 Workspace settings routes

```txt
/[workspaceSlug]/settings/general
/[workspaceSlug]/settings/members
/[workspaceSlug]/settings/teams
/[workspaceSlug]/settings/workflow
/[workspaceSlug]/settings/labels
/[workspaceSlug]/settings/templates
/[workspaceSlug]/settings/custom-fields
/[workspaceSlug]/settings/integrations
/[workspaceSlug]/settings/api
/[workspaceSlug]/settings/webhooks
/[workspaceSlug]/settings/security
/[workspaceSlug]/settings/audit-log
/[workspaceSlug]/settings/import-export
/[workspaceSlug]/settings/billing
/[workspaceSlug]/settings/ai
```

The AI settings route can remain absent until AI is implemented.

## 10.11 HTTP route handlers

Initial useful handlers:

```txt
/api/auth/[...all]
GET  /api/health
```

Later handlers:

```txt
POST /api/webhooks/github
POST /api/webhooks/slack
GET/POST /api/integrations/[provider]/callback
POST /api/import/[source]
POST /api/export
```

Optional future AI handlers:

```txt
POST /api/ai/chat
POST /api/ai/spec-to-issues
POST /api/ai/summarize
POST /api/mcp or MCP-specific transport endpoint
```

## 10.12 Future public REST API

A future public API can expose:

```txt
/api/v1/workspaces
/api/v1/teams
/api/v1/projects
/api/v1/issues
/api/v1/comments
/api/v1/labels
/api/v1/workflow-states
/api/v1/cycles
/api/v1/forms
/api/v1/search
/api/v1/webhooks
```

First-party UI mutations do not need to duplicate every operation as REST endpoints. Server Actions can handle internal product interactions.

## 10.13 Query-state rule

View modes and filters belong in URLs, not separate routes:

```txt
?view=board&status=in-progress&assignee=me&priority=urgent
```

Examples of valid view modes:

```txt
list
board
calendar
timeline
workload
```

---

# 11. Security, privacy, and enterprise architecture

## 11.1 Security fundamentals

- strict tenant isolation;
- object-level authorization on every query/mutation;
- server-side function-level permission checks;
- strong password policy;
- email verification;
- secure password reset;
- database-backed revocable sessions;
- CSRF/origin protection;
- secure cookies;
- rate limiting;
- input validation with Zod;
- safe DTO responses;
- output encoding/sanitization;
- secure file upload validation;
- webhook signature verification;
- audit logging.

## 11.2 Better Auth security requirements

Production configuration should eventually include:

- strong unique secret of at least 32 high-entropy characters;
- exact trusted origins;
- CSRF checks enabled;
- rate limiting enabled with durable storage where appropriate;
- secure cookie defaults;
- session expiration and refresh policy;
- encrypted OAuth tokens if provider tokens are stored;
- IP tracking behind trusted proxy headers only;
- database hooks for security audit events;
- proper serverless background task handling.

## 11.3 Authorization model

Initial roles:

| Capability                | Owner |   Admin    |    Member    | Viewer/Guest |
| ------------------------- | :---: | :--------: | :----------: | :----------: |
| View permitted work       |  yes  |    yes     |     yes      |     yes      |
| Create/edit assigned work |  yes  |    yes     |     yes      |  no/limited  |
| Comment                   |  yes  |    yes     |     yes      | configurable |
| Manage issues broadly     |  yes  |    yes     |   limited    |      no      |
| Manage projects           |  yes  |    yes     | configurable |      no      |
| Manage teams/workflow     |  yes  |    yes     |      no      |      no      |
| Invite/manage members     |  yes  |    yes     |      no      |      no      |
| Manage integrations       |  yes  |    yes     |      no      |      no      |
| Billing/security settings |  yes  | limited/no |      no      |      no      |
| Delete/transfer workspace |  yes  |     no     |      no      |      no      |

Future expansion:

- private teams;
- private projects;
- project guests;
- custom roles;
- field-level security;
- approval-based sensitive actions.

## 11.4 Audit events

Audit important events:

- sign-in/session creation;
- session revocation;
- password reset;
- email change;
- OAuth account linking;
- invitation sent/accepted/revoked;
- member role changed;
- member removed/deactivated;
- workspace settings changed;
- security settings changed;
- project/workflow changes;
- issue destructive actions;
- automation execution;
- integration configuration changes;
- data export;
- future AI/agent proposals and actions.

Audit events should distinguish:

```txt
human action
system action
automation action
integration action
external AI/agent action
```

## 11.5 Privacy and compliance direction

Architecture should eventually support:

- GDPR-style export/delete workflows;
- retention policies;
- audit exports;
- data-processing transparency;
- subprocessors documentation;
- incident response process;
- SOC 2 readiness;
- regional data residency as long-term enterprise expansion.

## 11.6 File security

- maximum file size;
- allowed MIME types;
- server-side content validation;
- signed URLs;
- permission-aware downloads;
- lifecycle deletion;
- malware scanning eventually.

---

# 12. UI/UX and design-system blueprint

## 12.1 UX principles

The interface should be:

- fast;
- calm;
- focused;
- dense but readable;
- accessible;
- predictable;
- keyboard-friendly;
- responsive;
- honest about errors and unavailable features.

## 12.2 Application shell

Recommended shell:

```txt
Left sidebar
  workspace switcher
  inbox
  my work
  search/command entry
  teams
  projects
  goals/roadmap eventually
  settings

Top/context bar
  breadcrumb
  view title
  saved view controls
  filters/share/actions
  primary create button

Main canvas
  list/board/calendar/timeline/dashboard/detail

Optional right panel
  issue details
  activity/context
  future AI assistant
```

## 12.3 Core UX patterns

### Creation

- quick create from anywhere;
- full creation form for complex cases;
- templates;
- duplicate warning eventually;
- optimistic creation only where safe;
- clear validation and recovery.

### Editing

- inline editing in table/list;
- explicit editing for complex forms;
- autosave for long-form descriptions if reliable;
- undo toast for reversible operations;
- confirmation for destructive operations.

### Board interactions

- drag-and-drop;
- keyboard-based movement;
- clear drop targets;
- optimistic update with rollback;
- multi-select eventually;
- screen-reader announcements.

### Filtering and view state

- filter chips;
- advanced filter builder;
- clear-all control;
- shareable URLs;
- saved views;
- distinction between “no data” and “no results for filters.”

### Detail view

- canonical page URL;
- side-panel detail where appropriate;
- responsive behavior;
- visible relationships/dependencies;
- activity/comments integrated;
- deep-linking to comments and fields.

## 12.4 Empty, loading, and error states

Every major view needs:

- first-use empty state;
- filtered empty state;
- loading skeleton matching layout;
- error state with retry;
- permission-denied state;
- integration-disconnected state where applicable;
- offline/reconnecting state eventually.

## 12.5 Accessibility requirements

Target WCAG 2.2 AA.

Required practices:

- semantic HTML;
- visible focus states;
- complete keyboard navigation;
- focus management in dialogs/panels;
- accessible names for icon buttons;
- appropriate ARIA only where semantic HTML is insufficient;
- color contrast compliance;
- no color-only meaning;
- reduced-motion support;
- keyboard alternatives for drag-and-drop;
- accessible charts or equivalent text/table representation.

## 12.6 Design-system inventory

Core primitives already exist or can be generated through the project’s shadcn/Base UI setup. Higher-level composed components will be needed for:

- app shell;
- workspace switcher;
- team/project navigation tree;
- data table;
- board;
- filter bar;
- saved view menu;
- issue composer;
- issue detail panel;
- rich text editor;
- activity feed;
- comments;
- notification list;
- charts/dashboard widgets;
- forms builder;
- automation rule builder;
- settings sections;
- audit log tables;
- empty/error states.

## 12.7 Performance expectations

- large lists must be virtualized or paginated;
- heavy charts/calendars should lazy-load;
- avoid unnecessary client-side rendering;
- keep mutations optimistic only where safe;
- use cursor pagination for large datasets;
- use stable query keys/caching carefully;
- board interactions should remain smooth with hundreds of visible cards;
- measure performance before optimizing prematurely.

---

# 13. Testing, quality, observability, and operations

## 13.1 Unit tests

Test:

- permission logic;
- validation schemas;
- issue numbering;
- rank/fractional ordering;
- workflow transition rules;
- automation condition evaluation;
- utility functions;
- entitlement logic.

## 13.2 Integration tests

Use a real test database for:

- tenant isolation;
- workspace/team/project access;
- object-level permissions;
- issue CRUD;
- issue moves;
- transactions and rollback;
- invitations;
- activity/audit event writing;
- automation side effects;
- integration webhook processing.

## 13.3 End-to-end tests

Critical flows:

- sign up/sign in;
- create workspace;
- invite member;
- create team/project;
- create/edit/move issue;
- use filters/views;
- triage issue;
- plan cycle;
- submit form;
- manage members/roles;
- verify forbidden access behavior.

## 13.4 Accessibility testing

- automated axe scans;
- keyboard-only critical flows;
- focus behavior tests;
- screen-reader smoke checks for core flows.

## 13.5 CI quality gates

Minimum CI pipeline should include:

- format/lint;
- typecheck;
- unit tests;
- integration tests;
- migration validation;
- build;
- dependency/security audit;
- E2E smoke tests.

## 13.6 Observability

Production eventually needs:

- structured logs;
- correlation IDs;
- exception tracking;
- performance traces;
- database slow-query visibility;
- job failure dashboards;
- integration sync failure visibility;
- audit log inspection;
- uptime/health monitoring.

## 13.7 Operational requirements

- migration rollback strategy;
- backup/restore procedures;
- environment separation;
- secret rotation;
- disaster recovery plan;
- incident response process;
- deployment rollback strategy;
- feature flags for risky functionality.

---

# 14. Implementation roadmap

The roadmap is ordered so every phase creates a reliable foundation for the next.

> **Amendment (2026-12-09):** for the v1 release slice, this phase ordering is
> superseded by `docs/spec/005-release-shape.md`. The owner simplified the
> scope in a post-audit brainstorm: team sidebar = Issues + Cycles only;
> views = list + board only; backlog/triage are states rather than screens;
> milestones, calendar, timeline, and table-as-separate-view are cut from v1;
> build order is Cycles → Projects → Settings → Workspace home. This document
> remains the long-term vision; spec 005 defines what "complete" means for
> the first release.

## Phase 0 — architecture lock and project hygiene

Goal: eliminate ambiguity before feature implementation.

Deliver:

- confirm Team as first-class domain object;
- decide workspace/team/project/issue key strategy;
- organize database schema structure;
- define server-only DAL/policy boundaries;
- define audit/activity event strategy;
- validate current Next.js version patterns from installed documentation;
- establish test strategy and CI expectations.

Exit criteria:

- no unresolved tenancy/domain ambiguity;
- implementation structure supports the roadmap;
- schema changes can be migrated safely.

## Phase 1 — tenancy, workspace, teams, and permissions

Deliver:

- Better Auth organization plugin;
- organization client plugin;
- workspace creation/onboarding;
- workspace switching/active workspace;
- invitations;
- member roles;
- default team creation;
- team schema and membership;
- server-side access-policy helpers;
- audit hooks for auth/membership events.

Exit criteria:

- users can create/join/switch workspaces;
- last-owner protections work;
- unauthorized cross-tenant access fails in tests;
- every protected operation has a central authorization path.

## Phase 2 — core work graph: projects, workflows, labels, issues

Deliver:

- project CRUD/archive;
- workflow states;
- labels;
- issue schema and CRUD;
- team-based issue numbering;
- priorities/types/statuses;
- assignees/dates/estimates;
- sub-issues;
- issue relationships foundation;
- comments;
- activity events.

Exit criteria:

- teams can manage real work end-to-end;
- relational integrity is enforced;
- issue activity is visible and auditable.

## Phase 3 — execution UX excellence

Deliver:

- application shell;
- workspace/team/project navigation;
- dense list/table;
- board/Kanban;
- fractional ordering;
- filters;
- saved views v1;
- My Work;
- issue detail page and contextual panel;
- command palette;
- keyboard shortcuts;
- polished empty/error/loading states.

Exit criteria:

- core workflows feel fast and reliable;
- keyboard accessibility is real;
- board ordering behaves correctly;
- core pages are production-quality rather than demo-quality.

## Phase 4 — planning: backlog, cycles, triage, milestones

Deliver:

- ranked backlog;
- cycle configuration and recurring cycles;
- cycle assignment and rollover;
- triage inbox;
- triage actions;
- project milestones;
- dependencies;
- project updates;
- workload v1.

Exit criteria:

- teams can plan repeatable execution cycles;
- incoming work can be controlled through triage;
- project leads can communicate progress clearly.

## Phase 5 — collaboration and platform depth

Deliver:

- notifications/inbox;
- notification preferences;
- attachments/object storage;
- forms/intake;
- automation rules v1;
- recurring issues;
- full-text search;
- advanced filtering;
- import/export foundation.

Exit criteria:

- users are notified reliably;
- work can enter through structured intake;
- routine process automation works with visible run history;
- files are stored safely outside relational rows.

## Phase 6 — reporting and organizational alignment

Deliver:

- team analytics;
- project analytics;
- cycle reports;
- burndown/burnup/cumulative flow;
- custom dashboards v1;
- goals/key results;
- initiatives;
- portfolio view.

Exit criteria:

- leadership can understand execution without manual status chasing;
- reports drill into real underlying work.

## Phase 7 — integrations and public platform

Deliver:

- GitHub integration;
- Slack integration;
- email intake;
- calendar integration;
- Jira/Linear/GitHub/CSV import;
- export/backup;
- REST API v1;
- API tokens/scopes;
- webhooks;
- integration sync logs.

Exit criteria:

- Prism can coexist with real team tooling;
- migration into Prism is credible;
- external systems can integrate safely.

## Phase 8 — enterprise and monetization readiness

Deliver:

- billing/plans/seats;
- entitlement enforcement;
- MFA/passkeys hardening;
- SSO/SAML/OIDC;
- SCIM;
- custom roles groundwork;
- audit export;
- retention controls;
- security/admin console;
- compliance documentation foundation.

Exit criteria:

- security-conscious organizations can evaluate Prism;
- access/entitlement logic is centralized;
- audit/compliance evidence exists.

## Phase 9 — optional AI expansion

Only after the non-AI product is stable should the AI lane begin.

See Section 15.

## Phase 10 — advanced expansion

Potential later expansions:

- realtime collaboration/presence;
- lightweight docs;
- whiteboards;
- mobile applications;
- offline mode;
- advanced resource planning;
- customer portals;
- custom objects;
- marketplace/extensions;
- AI agents/MCP interoperability.

---

# 15. Optional AI expansion blueprint

## 15.1 Position of AI in the product strategy

AI is valuable but optional. It is not required for Prism to be useful.

The correct sequence is:

```txt
First: reliable work graph, tenancy, permissions, workflows, UX, events
Then: optional AI capabilities built on top of that trustworthy system
```

AI must not become a way to bypass weak product foundations. AI quality depends on clean data, permissions, relationships, and historical context.

## 15.2 AI product principles

1. AI must be permission-aware.
2. AI must use tenant-scoped context only.
3. AI writes should be proposals first, especially when consequential.
4. AI actions must be auditable.
5. AI output must be structured and validated.
6. AI should cite source issues/projects/comments/docs where possible.
7. AI features must have cost/rate controls.
8. AI can be disabled at workspace level.
9. The product remains fully useful without AI.

## 15.3 Possible AI features

### AI-assisted issue creation

Convert natural language into structured issue drafts:

- title;
- type;
- priority;
- assignee;
- project;
- labels;
- due date;
- description;
- acceptance criteria.

The user confirms before creation.

### Spec-to-plan/spec-to-issues

Input:

- specification;
- product requirement document;
- meeting notes;
- customer feedback;
- design brief;
- transcript.

Output:

- project summary;
- milestones;
- issue breakdown;
- dependencies;
- priorities;
- acceptance criteria;
- risks;
- test cases.

All output should be previewed and editable before anything is created.

### Summarization

- issue summary;
- long comment-thread summary;
- project progress summary;
- cycle summary;
- incident timeline;
- stakeholder-specific summary;
- “what changed since yesterday?”

### AI triage assistance

Suggest:

- issue type;
- priority/severity;
- team;
- assignee;
- project;
- labels;
- duplicate candidates;
- missing information.

Human approval remains central until trust is proven.

### Duplicate/related work detection

Use semantic retrieval to detect:

- duplicates;
- related issues;
- recurring customer themes;
- repeated incident patterns;
- existing work that solves a new request.

### Planning intelligence

- break large issues into sub-issues;
- identify missing acceptance criteria;
- detect unrealistic timelines;
- propose dependencies;
- recommend cycle scope;
- detect overloaded assignees;
- identify stale blockers;
- highlight scope creep.

### Risk/status intelligence

Inspect:

- blocked issues;
- overdue milestones;
- unassigned high-priority work;
- increasing scope;
- long time in review;
- dependency chains;
- missing project updates.

Produce:

- risk explanations;
- suggested interventions;
- project update drafts;
- executive summaries.

### AI search and question answering

Users can ask:

- “What is blocking the mobile release?”
- “Which issues mention checkout failures?”
- “What changed in billing this week?”
- “Which high-priority bugs have no owner?”
- “What did we decide about onboarding?”

Answers should link back to source records.

## 15.4 AI architecture requirements

Before AI features are enabled, the system needs:

- model/provider abstraction;
- tenant-aware context retrieval;
- permission filtering;
- structured output validation;
- prompt/version tracking;
- token/cost metering;
- AI audit events;
- user feedback capture;
- evaluation datasets;
- adversarial/prompt-injection testing;
- workspace-level enable/disable settings.

## 15.5 AI safety and governance

- no cross-tenant retrieval;
- no hidden writes;
- no destructive autonomous action initially;
- proposals for consequential operations;
- rollback where possible;
- clear labeling of AI-generated content;
- actor type recorded as AI/agent;
- workspace-level data-use controls;
- model-provider transparency.

---

# 16. Future MCP and external AI-tool interoperability

## 16.1 Concept

A powerful future idea is to let users connect external AI tools — for example Claude, ChatGPT, coding agents, or other MCP-compatible clients — directly to Prism.

The user should eventually be able to work inside their preferred AI tool and say things like:

- “Show me what is blocked in the mobile release.”
- “Create a bug from this conversation and assign it to the platform team.”
- “Break this feature into implementation issues in Prism.”
- “Summarize the current cycle.”
- “Draft a project update for the billing project.”
- “Move ENG-123 to review and link this pull request.”

The external AI tool would interact with Prism through a controlled interface rather than receiving unrestricted database access.

## 16.2 Why MCP is a strong fit

MCP can expose Prism as a structured context-and-action server to compatible AI clients.

Prism could expose:

### Resources/context

- workspace/team/project metadata;
- issue details;
- comments;
- project updates;
- workflow definitions;
- filtered work views;
- documentation;
- audit/activity context where permitted.

### Tools/actions

- search issues;
- create issue draft;
- update issue fields;
- move issue status;
- create project plan;
- add comment;
- link issues;
- generate summary;
- draft project update;
- propose bulk changes.

### Prompts/templates

- triage issue;
- write acceptance criteria;
- summarize project;
- prepare cycle review;
- break down feature;
- analyze blockers.

## 16.3 Non-negotiable security model

External AI access must go through the same server-side policy layer as everything else.

Requirements:

- OAuth or scoped token authentication;
- explicit user consent;
- tenant-scoped permissions;
- no direct database access;
- no bypassing server actions/DAL;
- read/write scope separation;
- approval required for sensitive writes;
- audit actor recorded as external agent/client;
- revocation UI;
- rate limiting;
- IP/client metadata logging;
- prompt-injection-aware tool descriptions and validation.

## 16.4 Suggested future MCP implementation phases

### MCP phase A — read-only context

- authenticate external client;
- expose read-only work search/context;
- verify permission trimming;
- log access.

### MCP phase B — draft/proposal writes

- allow AI client to create proposals;
- user approves inside Prism;
- approved proposal executes through normal mutations.

### MCP phase C — limited direct writes

- low-risk writes such as comments or draft issues;
- scoped permissions;
- reversible actions.

### MCP phase D — agent workflows

- recurring agents;
- triage assistants;
- project-manager agents;
- coding-agent integrations;
- run history and approvals.

## 16.5 Important product distinction

Prism should not depend on any single AI provider or client.

The long-term vision is:

```txt
Prism is the system of record.
External AI tools are interoperable participants.
Prism controls permissions, auditability, and execution.
```

This keeps the product open and future-proof.

---

# 17. Long-term ideas and expansion parking lot

These ideas are valuable but should not distract the core roadmap.

## 17.1 Collaboration expansion

- realtime presence;
- collaborative editing;
- lightweight documents;
- decision records;
- whiteboards;
- project announcements/posts;
- client-facing shared dashboards.

## 17.2 Developer expansion

- coding-agent assignment;
- automated branch/PR creation;
- repository-aware issue context;
- CI/CD failure intelligence;
- release-note generation;
- deployment tracking.

## 17.3 Enterprise expansion

- custom objects;
- advanced custom fields;
- field-level permissions;
- multi-region data residency;
- enterprise key management;
- legal hold;
- advanced compliance automation.

## 17.4 Productivity expansion

- native mobile apps;
- offline mode;
- browser extension;
- email-to-issue;
- voice-to-issue;
- personal task planning;
- time tracking;
- capacity planning.

## 17.5 Platform expansion

- app marketplace;
- custom extensions;
- public developer portal;
- workflow/scripting engine;
- event streaming;
- MCP server/client ecosystem.

---

# 18. Key architectural decisions and defaults

## Decision 1: Use Drizzle, not Prisma ORM

Although the project name is Prism, the existing implementation uses Drizzle ORM. Continue with Drizzle because it is already integrated with Neon, Better Auth, migrations, and the current codebase.

## Decision 2: Better Auth organizations represent workspaces

Use the Better Auth organization plugin rather than hand-building organization membership and invitations.

Wrap it in Prism-specific policy and domain services.

## Decision 3: Teams are first-class from the beginning

Even if small customers only use one default team, the schema and product architecture should support multiple teams.

This avoids a costly future migration.

## Decision 4: Issues belong to teams, not only projects

Projects organize outcomes. Teams own execution.

Issue keys are team-based.

## Decision 5: Server Actions plus server-only DAL for first-party UI

Do not recreate a complete REST API just for the product’s own interface. Use Server Actions carefully, with the same rigor as public endpoints.

Use Route Handlers for streaming, webhooks, callbacks, health, and future external APIs.

## Decision 6: Audit/activity events are foundational

Do not postpone activity/audit infrastructure until after the product is built. Notifications, reporting, automation, integrations, and future AI all depend on reliable events.

## Decision 7: AI is optional and later

The initial product must be fully valuable without AI. AI/MCP are expansion lanes after the core system is stable.

## Decision 8: Fractional indexing for ordering

Use fractional indexing rather than integer position rewriting.

## Decision 9: Files belong in object storage

Do not store base64 files in relational rows.

## Decision 10: Production security is a feature

Tenant isolation, auditability, testing, accessibility, observability, and reliability are part of the product, not chores to postpone indefinitely.

---

# 19. Blueprint audit and gap analysis

## 19.1 Coverage audit

| Area                     | Covered | Notes                                         |
| ------------------------ | :-----: | --------------------------------------------- |
| Authentication           |   yes   | core now, MFA/SSO later                       |
| Workspace/tenancy        |   yes   | Better Auth organizations                     |
| Teams                    |   yes   | first-class architectural decision            |
| Roles/RBAC               |   yes   | base roles now, custom enterprise roles later |
| Projects                 |   yes   | outcome-oriented containers                   |
| Issues                   |   yes   | core work object fully defined                |
| Workflow states          |   yes   | team-owned customizable workflows             |
| Cycles                   |   yes   | phase 4                                       |
| Triage                   |   yes   | phase 4                                       |
| Views                    |   yes   | list/board/calendar/timeline/backlog/workload |
| Comments/activity        |   yes   | foundational collaboration                    |
| Notifications            |   yes   | event-driven phase 5                          |
| Forms/intake             |   yes   | phase 5                                       |
| Automation               |   yes   | phase 5                                       |
| Reporting/dashboards     |   yes   | phase 6                                       |
| Goals/portfolios         |   yes   | phase 6                                       |
| Integrations             |   yes   | phase 7                                       |
| API/webhooks             |   yes   | phase 7                                       |
| Billing/enterprise       |   yes   | phase 8                                       |
| AI                       |   yes   | optional phase 9+                             |
| MCP/external AI tools    |   yes   | optional future expansion                     |
| Accessibility            |   yes   | WCAG 2.2 AA target                            |
| Testing/CI               |   yes   | quality gates defined                         |
| Observability/operations |   yes   | production operations included                |
| Mobile/offline           | partial | parking lot, not core                         |
| Docs/whiteboards/chat    | partial | expansion modules, not initial core           |

## 19.2 Main risks

### Risk: scope explosion

Mitigation: strict phase gates and refusal to build advanced modules before foundations are stable.

### Risk: wrong tenancy model

Mitigation: adopt workspace → team → issue ownership now.

### Risk: permissions inconsistent across features

Mitigation: central server-side policy layer and integration tests.

### Risk: activity/audit postponed too long

Mitigation: implement event infrastructure in the earliest domain phases.

### Risk: UI becomes cluttered

Mitigation: progressive disclosure, opinionated defaults, saved views, and strong information architecture.

### Risk: AI distracts from core product value

Mitigation: AI is explicitly optional and deferred until the core is reliable.

### Risk: external AI access creates security exposure

Mitigation: MCP/external AI access must use scoped permissions, user consent, audit logging, and server-side policy enforcement.

## 19.3 Deliberately deferred capabilities

These are not rejected, only deferred:

- full realtime collaborative editing;
- native mobile applications;
- offline-first behavior;
- complete whiteboard product;
- full Slack-like chat;
- advanced resource/time-off planning;
- custom enterprise roles;
- public marketplace;
- autonomous coding agents;
- MCP write access.

## 19.4 Non-negotiable quality gates

No phase should be called complete unless:

- tenant isolation is tested;
- authorization is server-side;
- important operations are audited;
- validation exists at boundaries;
- loading/error/empty states are real;
- accessibility is considered;
- tests cover critical behavior;
- no dead UI is shipped intentionally.

---

# 20. Immediate next implementation slice

Authentication is mostly complete, but the next implementation milestone should not be Kanban or AI.

The next correct milestone is:

> **Tenancy foundation: Better Auth organizations/workspaces, teams, invitations, RBAC policy layer, workspace onboarding/switching, and audit-aware server-side access control.**

## 20.1 First implementation sequence

1. Add and configure the Better Auth organization plugin.
2. Add the organization client plugin.
3. Generate/update Drizzle schema and migrations.
4. Decide final table naming for organization/workspace.
5. Enable teams in the organization plugin.
6. Create a default team when a workspace is created.
7. Implement workspace creation/onboarding.
8. Implement workspace switching and active workspace behavior.
9. Implement invitation UI and acceptance flow.
10. Add server-only helpers:
    - `requireSession`;
    - `requireWorkspaceAccess`;
    - `requireWorkspacePermission`;
    - `getWorkspaceContext`.
11. Add audit hooks for security/membership events.
12. Write integration tests proving:
    - users only access their own workspaces;
    - roles behave correctly;
    - last-owner protections hold;
    - invitations expire/revoke correctly;
    - cross-tenant object access is denied.

## 20.2 After tenancy is correct

Only then start:

1. projects;
2. workflow states;
3. labels;
4. issues;
5. comments/activity;
6. application shell;
7. list/board/detail UX.

That sequence gives Prism a solid production foundation instead of a visually impressive but structurally weak product.

---

# Final summary

Prism should become a complete work execution platform, not a thin task tracker.

The correct long-term system is:

```txt
Secure multi-tenant identity
+ first-class teams and workspaces
+ strong project/issue/workflow model
+ fast polished execution UX
+ planning, triage, cycles, dependencies, reporting
+ forms, automation, notifications, integrations
+ enterprise security, auditability, API, billing
+ optional AI and MCP interoperability after the core is stable
```

The most important next step is not breadth. It is correctness.

Build the tenancy and permission foundation first. Then the work graph. Then the execution UX. Then planning. Then automation/reporting/integrations. Only after that should AI and MCP capabilities be added as powerful optional layers.

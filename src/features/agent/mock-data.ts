import type {
  AiExecutionMode,
  AiMessage,
  AiThread,
} from "@/features/agent/schemas";

// Temporary UI-prototype fixtures used to validate layout, auto-collapsing
// sidebar, HITL approval cards, RAG citations, disambiguation, live UI
// actions, and Free/Pro gating before wiring /api/agent/* in Phase 1.

export const QUICK_PROMPTS = [
  "What is blocking the mobile release?",
  "Move ENG-18 to In Review",
  "Open Projects and summarize status",
  "Create a bug for login timeout",
  "Delete the slack issue",
] as const;

export function createSeedThreads(workspaceSlug: string): AiThread[] {
  return [
    {
      id: "thread-demo-1",
      title: "Release blockers & ENG-18",
      mode: "ask",
      updatedAt: "2m ago",
      messages: [
        {
          id: "m-1",
          role: "user",
          content: "What is blocking the mobile release?",
          createdAt: "2m ago",
        },
        {
          id: "m-2",
          role: "assistant",
          content:
            "Two open issues are currently flagged as risks for the upcoming release: an overdue API rate-limit ticket and a notification retry bug still waiting on review.",
          steps: [
            {
              id: "s-1",
              label: "Analyzed workspace context & active cycles",
              status: "done",
            },
            {
              id: "s-2",
              label: "Hybrid search (pgvector + FTS): matched 4 records",
              status: "done",
            },
            {
              id: "s-3",
              label: "Grounded summary with source citations",
              status: "done",
            },
          ],
          citations: [
            {
              id: "c-1",
              label: "ENG-18",
              href: `/${workspaceSlug}/issues/ENG-18`,
              kind: "issue",
            },
            {
              id: "c-2",
              label: "ENG-43",
              href: `/${workspaceSlug}/issues/ENG-43`,
              kind: "issue",
            },
            {
              id: "c-3",
              label: "Projects",
              href: `/${workspaceSlug}/projects`,
              kind: "project",
            },
          ],
          createdAt: "2m ago",
        },
        {
          id: "m-3",
          role: "user",
          viaVoice: true,
          content: "Move ENG-18 to In Review",
          createdAt: "Just now",
        },
        {
          id: "m-4",
          role: "assistant",
          content:
            "I found ENG-18 and verified that In Review is a valid workflow state. Because you are in Ask for review mode, please approve before I update the board.",
          steps: [
            { id: "s-4", label: "Located issue ENG-18", status: "done" },
            {
              id: "s-5",
              label: "Checked RBAC (issue:update allowed)",
              status: "done",
            },
            {
              id: "s-6",
              label: "Waiting for human approval",
              status: "waiting",
            },
          ],
          proposal: {
            id: "prop-eng-18",
            toolName: "update_issue",
            tier: "write_safe",
            title: "Move ENG-18 to In Review",
            summary: "Undo send — 10 second window",
            changes: [{ field: "State", from: "Todo", to: "In Review" }],
            status: "pending",
            undoAvailable: true,
          },
          createdAt: "Just now",
        },
      ],
    },
    {
      id: "thread-demo-2",
      title: "Sprint planning notes",
      mode: "auto_safe",
      updatedAt: "Yesterday",
      messages: [
        {
          id: "m-20",
          role: "user",
          content: "Summarize what shipped in the last cycle.",
          createdAt: "Yesterday",
        },
        {
          id: "m-21",
          role: "assistant",
          content:
            "The last cycle closed 12 issues with 3 unfinished items rolled forward cleanly into the active cycle. Check Projects for cross-team milestone health.",
          steps: [
            { id: "s-20", label: "Read completed cycle stats", status: "done" },
            { id: "s-21", label: "Prepared executive summary", status: "done" },
          ],
          citations: [
            {
              id: "c-20",
              label: "My Work",
              href: `/${workspaceSlug}/my-work`,
              kind: "update",
            },
          ],
          createdAt: "Yesterday",
        },
      ],
    },
  ];
}

export function buildSimulatedReply({
  prompt,
  workspaceSlug,
  mode,
  viaVoice,
}: {
  prompt: string;
  workspaceSlug: string;
  mode: AiExecutionMode;
  viaVoice?: boolean;
}): AiMessage {
  const normalized = prompt.toLowerCase();
  const id = `m-${Date.now()}`;

  if (normalized.includes("project")) {
    return {
      id,
      role: "assistant",
      content:
        "I navigated the left pane to Projects so you can review health and milestones side by side.",
      steps: [
        {
          id: `${id}-1`,
          label: "Planned UI action: navigate_to(/projects)",
          status: "done",
        },
        {
          id: `${id}-2`,
          label: "Opened Projects view in workspace pane",
          status: "done",
        },
      ],
      citations: [
        {
          id: `${id}-c1`,
          label: "Projects",
          href: `/${workspaceSlug}/projects`,
          kind: "project",
        },
      ],
      uiActions: [{ type: "navigate_to", href: `/${workspaceSlug}/projects` }],
      createdAt: "Just now",
    };
  }

  if (normalized.includes("create") || normalized.includes("new bug")) {
    return {
      id,
      role: "assistant",
      content:
        "I opened the New Issue dialog on the left so you can review the fields before saving.",
      steps: [
        {
          id: `${id}-1`,
          label: "Extracted intent: create_issue (Bug, High)",
          status: "done",
        },
        {
          id: `${id}-2`,
          label: "Triggered live UI action: open_create_draft",
          status: "done",
        },
      ],
      uiActions: [{ type: "open_create_draft", entity: "issue" }],
      createdAt: "Just now",
    };
  }

  if (normalized.includes("delete")) {
    return {
      id,
      role: "assistant",
      content:
        "Multiple issues matched your request. Pick the exact issue before I prepare a destructive confirmation:",
      steps: [
        {
          id: `${id}-1`,
          label: "Searched matching issues (2 candidates found)",
          status: "done",
        },
        {
          id: `${id}-2`,
          label: "Blocked blind delete — disambiguation required",
          status: "waiting",
        },
      ],
      disambiguation: {
        prompt: "Which issue did you mean?",
        options: [
          {
            id: "eng-14",
            key: "ENG-14",
            title: "Slack notifications for mentions",
            subtitle: "Todo · Engineering",
          },
          {
            id: "eng-42",
            key: "ENG-42",
            title: "Slack webhook retry backoff",
            subtitle: "In Progress · Engineering",
          },
        ],
      },
      createdAt: "Just now",
    };
  }

  if (normalized.includes("move") || normalized.includes("eng-18")) {
    const autoApplied = mode === "auto_safe";
    return {
      id,
      role: "assistant",
      content: autoApplied
        ? `Auto (safe) executed this reversible move${viaVoice ? " from your voice command" : ""}. You can undo it anytime.`
        : "Please review and approve this state change before I apply it to the board.",
      steps: [
        { id: `${id}-1`, label: "Located ENG-18", status: "done" },
        {
          id: `${id}-2`,
          label: "Verified RBAC (issue:update)",
          status: "done",
        },
        {
          id: `${id}-3`,
          label: autoApplied
            ? "Applied state change (simulated)"
            : "Waiting for human approval",
          status: autoApplied ? "done" : "waiting",
        },
      ],
      proposal: {
        id: `prop-${Date.now()}`,
        toolName: "update_issue",
        tier: "write_safe",
        title: "Move ENG-18 to In Review",
        summary: "Undo send — 10 second window",
        changes: [{ field: "State", from: "Todo", to: "In Review" }],
        status: autoApplied ? "approved" : "pending",
        undoAvailable: true,
      },
      createdAt: "Just now",
    };
  }

  return {
    id,
    role: "assistant",
    content:
      "I checked the workspace context and found matching work across Engineering. Try asking me to open Projects, create a bug, move ENG-18, or delete the Slack issue to preview every live flow.",
    steps: [
      {
        id: `${id}-1`,
        label: "Read live route & filter context",
        status: "done",
      },
      {
        id: `${id}-2`,
        label: "Queried workspace graph (simulated preview)",
        status: "done",
      },
    ],
    citations: [
      {
        id: `${id}-c1`,
        label: "Home",
        href: `/${workspaceSlug}`,
        kind: "update",
      },
    ],
    createdAt: "Just now",
  };
}

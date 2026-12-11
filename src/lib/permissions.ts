import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";

// One authorization definition shared by server and client — imported by
// organizationClient, so this module must never import anything server-only.
//
// The defaults are merged, never replaced: overriding a role without its
// original statements would silently strip organization/member/team rights
// (the plugin docs warn about exactly this). Domain resources extend the
// same access controller, so every permission check — plugin or domain —
// goes through one mechanism.
//
// Narrowing beyond capability is not expressible here and does not belong
// here: "delete *own* comment" is a permission to delete comments plus an
// ownership check in the data layer.
const statement = {
  ...defaultStatements,
  project: ["create", "update", "delete"],
  issue: ["create", "update", "delete"],
  cycle: ["create", "update", "delete"],
  label: ["create", "update", "delete"],
  comment: ["create", "update", "delete"],
  savedView: ["create", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

export const owner = ac.newRole({
  ...ownerAc.statements,
  project: ["create", "update", "delete"],
  issue: ["create", "update", "delete"],
  cycle: ["create", "update", "delete"],
  label: ["create", "update", "delete"],
  comment: ["create", "update", "delete"],
  savedView: ["create", "update", "delete"],
});

export const admin = ac.newRole({
  ...adminAc.statements,
  savedView: ["create", "update", "delete"],
  project: ["create", "update", "delete"],
  issue: ["create", "update", "delete"],
  cycle: ["create", "update", "delete"],
  label: ["create", "update", "delete"],
  comment: ["create", "update", "delete"],
});

// Members can build and organize work but not destroy it: no deleting
// issues, projects, or labels. Comment delete is narrowed to one's own
// comments in the data layer — capability here, ownership there.
export const member = ac.newRole({
  ...memberAc.statements,
  project: ["create", "update"],
  issue: ["create", "update"],
  cycle: ["create", "update"],
  label: ["create", "update"],
  comment: ["create", "delete"],
  savedView: ["create", "update"],
});

export const roles = { owner, admin, member };

// The matrix is derived from the same role objects that enforce access. UI
// copy can therefore explain the fixed role model without becoming a second,
// divergent permission source. It is read-only product transparency, not a
// custom-permission editor.
function roleMatrixEntry(
  label: string,
  permission: Parameters<typeof member.authorize>[0],
) {
  return {
    label,
    member: member.authorize(permission).success,
    admin: admin.authorize(permission).success,
    owner: owner.authorize(permission).success,
  };
}

export const WORKSPACE_ROLE_PERMISSION_MATRIX = [
  roleMatrixEntry("Create and update issues", {
    issue: ["create", "update"],
  }),
  roleMatrixEntry("Delete issues", { issue: ["delete"] }),
  roleMatrixEntry("Create and update projects", {
    project: ["create", "update"],
  }),
  roleMatrixEntry("Delete projects", { project: ["delete"] }),
  roleMatrixEntry("Create and update cycles", {
    cycle: ["create", "update"],
  }),
  roleMatrixEntry("Delete cycles", { cycle: ["delete"] }),
  roleMatrixEntry("Create and update labels", {
    label: ["create", "update"],
  }),
  roleMatrixEntry("Delete labels", { label: ["delete"] }),
  roleMatrixEntry("Create comments", { comment: ["create"] }),
  roleMatrixEntry("Invite people", { invitation: ["create"] }),
  roleMatrixEntry("Change member roles", { member: ["update"] }),
  roleMatrixEntry("Remove members", { member: ["delete"] }),
  roleMatrixEntry("Create and configure teams", {
    team: ["create", "update"],
  }),
  roleMatrixEntry("Delete teams", { team: ["delete"] }),
  roleMatrixEntry("Update workspace identity", {
    organization: ["update"],
  }),
  roleMatrixEntry("Delete workspace", { organization: ["delete"] }),
] as const;

export const WORKSPACE_ROLES = ["member", "admin", "owner"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

// Owners are created or promoted inside the workspace; invitations never
// carry ownership as their initial blast radius.
export const INVITABLE_WORKSPACE_ROLES = WORKSPACE_ROLES.filter(
  (role) => role !== "owner",
) as ["member", "admin"];

// better-auth 1.7.x stores organization roles as comma-separated lists
// ("admin,owner"). Mirror the plugin's parseRoleList semantics here rather
// than importing its private dist path — whitespace is insignificant and
// every role comparison in the app must go through this helper.
export function parseRoleList(
  value: string | string[] | null | undefined,
): string[] {
  if (!value) {
    return [];
  }
  return (Array.isArray(value) ? value : [value])
    .flatMap((role) => role.split(","))
    .map((role) => role.trim())
    .filter(Boolean);
}

export function hasRole(
  value: string | string[] | null | undefined,
  role: "owner" | "admin" | "member",
): boolean {
  return parseRoleList(value).includes(role);
}

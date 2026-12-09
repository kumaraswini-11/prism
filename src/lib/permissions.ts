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

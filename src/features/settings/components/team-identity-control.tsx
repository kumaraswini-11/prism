"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { updateTeamIdentityAction } from "@/app/(workspace)/[workspaceSlug]/settings/teams/actions";
import { IconColorPicker } from "@/components/icon-color-picker";
import { FieldError } from "@/components/shadcn-ui/field";
import {
  defaultEntityIdentity,
  type EntityColorName,
  type EntityIconName,
  isEntityColor,
  isEntityIcon,
} from "@/lib/entity-icon";

type Identity = { icon: EntityIconName; color: EntityColorName };

function resolveIdentity(team: {
  name: string;
  icon: string | null;
  color: string | null;
}): Identity {
  const fallback = defaultEntityIdentity(team.name);
  return {
    icon: team.icon && isEntityIcon(team.icon) ? team.icon : fallback.icon,
    color:
      team.color && isEntityColor(team.color) ? team.color : fallback.color,
  };
}

// Immediate-save identity editing, Linear-style: click the tile, pick, done —
// no dialog and no save button, because the choice is fully reversible and
// previewed live inside the picker itself. Unset legacy rows preview the
// name-derived suggestion, matching what creation would have proposed.
//
// Rapid picking never races: selection applies optimistically so the control
// is never locked, and writes run through a serialized chain that coalesces
// to the latest desired state. Every write carries the complete identity, so
// the final write always represents final intent regardless of timing.
export function TeamIdentityControl({
  slug,
  team,
}: {
  slug: string;
  team: { id: string; name: string; icon: string | null; color: string | null };
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Identity>(() =>
    resolveIdentity(team),
  );

  const desiredRef = useRef(selection);
  const persistedRef = useRef(selection);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const pendingRef = useRef(0);

  // Adopt server state when it changes externally (e.g. the edit-team dialog)
  // — but never while own writes are in flight, since optimistic selection is
  // ahead of the server by definition and must not be clobbered mid-stream.
  // Primitive deps keep this honest: the effect fires only when persisted
  // identity actually changes, never on renders our own optimistic picks cause.
  const teamIcon = team.icon;
  const teamColor = team.color;
  const teamName = team.name;
  useEffect(() => {
    if (pendingRef.current === 0) {
      const resolved = resolveIdentity({
        name: teamName,
        icon: teamIcon,
        color: teamColor,
      });
      setSelection(resolved);
      desiredRef.current = resolved;
      persistedRef.current = resolved;
    }
  }, [teamIcon, teamColor, teamName]);

  function handleChange(next: Identity) {
    setSelection(next);
    desiredRef.current = next;
    setError(null);

    chainRef.current = chainRef.current.then(async () => {
      const target = desiredRef.current;
      const persisted = persistedRef.current;
      if (target.icon === persisted.icon && target.color === persisted.color) {
        return;
      }
      pendingRef.current += 1;
      try {
        const result = await updateTeamIdentityAction(slug, {
          teamId: team.id,
          icon: target.icon,
          color: target.color,
        });
        if (result && "error" in result && result.error) {
          setError(result.error);
          // Snap back to the persisted identity — the optimistic pick never
          // landed, and leaving it visible would lie about what saved.
          setSelection(persisted);
          desiredRef.current = persisted;
          return;
        }
        persistedRef.current = target;
        router.refresh();
      } finally {
        pendingRef.current -= 1;
      }
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <IconColorPicker
        icon={selection.icon}
        color={selection.color}
        name={team.name}
        onChange={handleChange}
      />
      {error ? <FieldError errors={[{ message: error }]} /> : null}
    </span>
  );
}

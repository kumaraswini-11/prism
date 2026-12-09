// No link back — the workspace sidebar is persistent navigation, and a
// not-found boundary cannot know the workspace slug honestly.
export default function IssueNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold">Issue not found</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This issue doesn&apos;t exist in the workspace — it may have been
          deleted, or the link is wrong. Numbers are never reused.
        </p>
      </div>
    </div>
  );
}

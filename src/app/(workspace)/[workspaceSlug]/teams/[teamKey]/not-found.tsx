// No link back — the workspace sidebar is persistent navigation, and a
// not-found boundary cannot know the workspace slug honestly.
export default function TeamNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold">Team not found</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This team doesn&apos;t exist in the workspace — it may have been
          removed, or the link is wrong.
        </p>
      </div>
    </div>
  );
}

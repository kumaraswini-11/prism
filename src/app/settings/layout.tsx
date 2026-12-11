// Account settings are intentionally outside the workspace shell: identity,
// security, and personal preferences are global across workspaces.
export default function AccountSettingsLayout({
  children,
}: LayoutProps<"/settings">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

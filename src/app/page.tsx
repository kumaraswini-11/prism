import { redirect } from "next/navigation";

// No public landing page yet — the product is the authenticated
// workspace, so root sends users to sign-in for now.
export default function RootPage() {
  redirect("/sign-in");
}

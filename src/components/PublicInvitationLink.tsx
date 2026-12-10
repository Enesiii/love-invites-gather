import { Link } from "@tanstack/react-router";
import { PUBLIC_INVITATION_ROUTE, publicInvitationParams } from "@/lib/invitation-url";
import type { ReactNode } from "react";

export function PublicInvitationLink({ path, children, className, target }: { path: string | null; children: ReactNode; className?: string; target?: string }) {
  const params = publicInvitationParams(path);
  if (!params) return null;
  return <Link to={PUBLIC_INVITATION_ROUTE} params={params} {...(className ? { className } : {})} {...(target ? { target, rel: "noopener noreferrer" } : {})}>{children}</Link>;
}

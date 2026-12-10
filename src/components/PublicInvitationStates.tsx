import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function PublicInvitationNotFound() {
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center"><h1 className="font-display text-3xl">Ftesa nuk u gjet</h1><p className="text-muted-foreground">Kjo ftesë nuk ekziston ose nuk është aktive.</p><Button asChild><Link to="/">Ftesa Jonë</Link></Button></main>;
}
export function PublicInvitationError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 px-6 text-center"><h1 className="font-display text-3xl">Ftesa nuk u ngarkua</h1><p className="text-muted-foreground">Provoni përsëri pas pak.</p><Button onClick={async () => { await router.invalidate(); reset(); }}>Provo përsëri</Button></main>;
}

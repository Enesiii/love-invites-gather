import { useDt } from "@/lib/dashboard-i18n";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { VAPID_PUBLIC_KEY } from "@/lib/site-config";
import { isOwnerPushOn, removeOwnerPush, saveOwnerPush } from "@/lib/owner-push.functions";

type State = "loading" | "on" | "off" | "busy" | "denied" | "unsupported" | "new-tab" | "error";

function keyBytes(b64: string) {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
const toB64 = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const supported = () => "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;

export function OwnerNotifications({ token }: { token: string }) {
  const [state, setState] = useState<State>("loading");
  const t = useDt();
  const save = useServerFn(saveOwnerPush);
  const remove = useServerFn(removeOwnerPush);
  const check = useServerFn(isOwnerPushOn);

  useEffect(() => {
    (async () => {
      if (!supported()) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return setState("off");
      const res = await check({ data: { token, endpoint: sub.endpoint } });
      setState(res.on ? "on" : "off");
    })().catch(() => setState("off"));
  }, [token, check]);

  const status: Record<State, string> = {
    loading: t("Duke kontrolluar…"),
    on: t("Njoftimet janë aktive në këtë pajisje."),
    off: t("Njoftimet janë joaktive."),
    busy: t("Ju lutem prisni…"),
    denied: t("Leja u refuzua. Lejoni njoftimet te cilësimet e shfletuesit."),
    unsupported: t("Kjo pajisje nuk i mbështet njoftimet. Në iPhone: shtojeni faqen në Home Screen dhe hapeni nga aty."),
    "new-tab": t("Hapeni panelin në një dritare të veçantë për të aktivizuar njoftimet."),
    error: t("Njoftimet nuk u aktivizuan. Provoni përsëri."),
  };

  async function enable() {
    if (!supported()) { toast.info(status.unsupported); return setState("unsupported"); }
    if (window.top !== window.self) { toast.info(status["new-tab"]); return setState("new-tab"); }
    setState("busy");
    try {
      const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.register("/push-sw.js");
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) as BufferSource }));
      const p = sub.getKey("p256dh");
      const a = sub.getKey("auth");
      if (!p || !a) throw new Error("keys");
      await save({ data: { token, endpoint: sub.endpoint, p256dh: toB64(p), auth: toB64(a) } });
      setState("on");
    } catch {
      setState("error");
    }
  }

  async function disable() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) await remove({ data: { token, endpoint: sub.endpoint } });
      setState("off");
    } catch {
      setState("error");
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="h-4 w-4" /> {t("Njoftimet")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Merrni njoftim në telefon sa herë që një mysafir përgjigjet.")} {status[state]}
          </p>
        </div>
        {state === "on" ? (
          <Button size="sm" variant="outline" onClick={disable}>{t("Çaktivizo njoftimet")}</Button>
        ) : (
          <Button size="sm" onClick={enable} disabled={state === "busy"}>
            {t("Aktivizo njoftimet")}
          </Button>
        )}
      </div>
    </section>
  );
}

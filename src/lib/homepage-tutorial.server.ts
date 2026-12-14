import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  HOMEPAGE_TUTORIAL_BUCKET,
  type HomepageTutorialContent,
} from "@/lib/homepage-tutorial";

export async function signHomepageTutorialImages(
  db: SupabaseClient<Database>,
  content: HomepageTutorialContent,
) {
  const paths = [...new Set(content.steps.flatMap((step) => (step.imagePath ? [step.imagePath] : [])))];
  const entries = await Promise.all(
    paths.map(async (path) => {
      const result = await db.storage.from(HOMEPAGE_TUTORIAL_BUCKET).createSignedUrl(path, 3600);
      if (result.error || !result.data?.signedUrl) return null;
      const signed = new URL(result.data.signedUrl);
      const browserBase = process.env["VITE_SUPABASE_URL"];
      const url = browserBase
        ? new URL(`${signed.pathname}${signed.search}`, browserBase).toString()
        : signed.toString();
      return [path, url] as const;
    }),
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}

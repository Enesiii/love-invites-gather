import { queryOptions } from "@tanstack/react-query";
import { getHomepageTutorial } from "@/lib/homepage-tutorial.functions";

export const homepageTutorialQueryOptions = queryOptions({
  queryKey: ["homepage-tutorial"],
  queryFn: () => getHomepageTutorial(),
  staleTime: 60_000,
});

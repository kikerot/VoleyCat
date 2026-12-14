import { Suspense } from "react";
import { MatchClient } from "./match-client";

export default function MatchPage() {
  return (
    <Suspense
      fallback={
        <div className="grid h-dvh place-items-center">
          <span className="flex items-center gap-3 text-fog">
            <span className="h-2 w-2 animate-pulse rounded-full bg-us" />
            Abriendo partido…
          </span>
        </div>
      }
    >
      <MatchClient />
    </Suspense>
  );
}

"use client";

import { useEffect, useState } from "react";

import { hydrateState } from "@/hub/state";
import { OfficeBuilderPanel } from "@/features/office/components/OfficeBuilderPanel";
import { createStarterOfficeMap, normalizeOfficeMap, type OfficeMap } from "@/lib/office/schema";
import { getPublishedOfficeMap } from "@/lib/office/store";

const WORKSPACE_ID = "default";
const OFFICE_ID = "hq";

export default function OfficeBuilderPage() {
  const [map, setMap] = useState<OfficeMap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hydrateState()
      .then(() => {
        const fallback = createStarterOfficeMap({
          workspaceId: WORKSPACE_ID,
          officeVersionId: "builder-draft",
          width: 1600,
          height: 900,
        });
        setMap(normalizeOfficeMap(getPublishedOfficeMap(WORKSPACE_ID), fallback));
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Gagal memuat data."));
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-background p-3">
      {map ? (
        <OfficeBuilderPanel initialMap={map} workspaceId={WORKSPACE_ID} officeId={OFFICE_ID} />
      ) : (
        <p role="status">{error ?? "Memuat…"}</p>
      )}
    </main>
  );
}

import { hubRequest, hydrateState } from "@/hub/state";
import * as office from "@/hub/routes/office";
import * as officeCall from "@/hub/routes/office-call";
import * as officeLayout from "@/hub/routes/office-layout";
import * as officePublish from "@/hub/routes/office-publish";
import * as officeText from "@/hub/routes/office-text";
import * as standupConfig from "@/hub/routes/standup-config";
import * as standupMeeting from "@/hub/routes/standup-meeting";
import * as standupRun from "@/hub/routes/standup-run";
import * as studio from "@/hub/routes/studio";
import * as taskStore from "@/hub/routes/task-store";

type Handler = (request: Request) => Promise<Response> | Response;
type Route = Partial<Record<"GET" | "POST" | "PUT" | "DELETE", Handler>>;

// Route API bawaan Claw3D berjalan di browser; penyimpanannya lewat src/hub/state.ts.
const ROUTES: Record<string, Route> = {
  "/api/studio": studio,
  "/api/task-store": taskStore,
  "/api/office": office,
  "/api/office/publish": officePublish,
  "/api/office/layout": officeLayout,
  "/api/office/call": officeCall,
  "/api/office/text": officeText,
  "/api/office/standup/config": standupConfig,
  "/api/office/standup/meeting": standupMeeting,
  "/api/office/standup/run": standupRun,
};

/** Pengganti fetch() untuk alamat "/api/..." milik Claw3D. */
export async function hubFetch(input: string, init?: RequestInit): Promise<Response> {
  const url = new URL(input, window.location.origin);
  if (url.pathname === "/api/runtime/custom") return hubRequest("/runtime", init);

  const method = (init?.method ?? "GET").toUpperCase() as keyof Route;
  const handler = ROUTES[url.pathname]?.[method];
  if (!handler) {
    return Response.json({ error: "Fitur ini belum tersedia di Claw3D versi CloudHub." }, { status: 501 });
  }
  try {
    await hydrateState();
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Gagal memuat data." }, { status: 503 });
  }
  return handler(new Request(url, init));
}


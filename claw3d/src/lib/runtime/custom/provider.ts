import type {
  EventFrame,
  GatewayConnectOptions,
  GatewayGapInfo,
  GatewayStatus,
} from "@/lib/gateway/GatewayClient";
import type { GatewayClient } from "@/lib/gateway/GatewayClient";
import {
  buildAgentMainSessionKey,
  parseAgentIdFromSessionKey,
} from "@/lib/gateway/GatewayClient";
import { hydrateState, readFile, writeFile } from "@/hub/state";
import {
  fetchCustomRuntimeJson,
  normalizeCustomBaseUrl,
  requestCustomRuntime,
} from "@/lib/runtime/custom/http";
import {
  blockInterruptedCards,
  delegatedMessageText,
  type DelegatedTask,
  type DelegationEvent,
  parseDelegation,
  runDelegation,
  STALE_MS,
} from "@/lib/runtime/custom/delegation";
import {
  buildAgentHandoffInstruction,
  buildDirectedAgentMessageInstruction,
} from "@/lib/runtime/agentMessaging";
import type {
  RuntimeCapability,
  RuntimeProvider,
  RuntimeProviderId,
} from "@/lib/runtime/types";

const CUSTOM_RUNTIME_CAPABILITIES: ReadonlySet<RuntimeCapability> = new Set([
  "agents",
  "sessions",
  "chat",
  "agent-messages",
  "agent-handoffs",
  "models",
  "agent-roles",
]);

type CustomRuntimeStateResponse = {
  agents?: Array<{ id: string; name: string; role?: string | null }> | null;
  profileName?: string | null;
  registry_profile?: string | null;
  active?: Record<string, unknown> | null;
  profile?: string | null;
  identity?: {
    name?: string | null;
    role?: string | null;
    lane?: string | null;
    model_id?: string | null;
  } | null;
  runtime?: {
    name?: string | null;
    version?: string | null;
    vendor?: string | null;
    status?: string | null;
    active_model?: string | null;
    governance?: string | null;
  } | null;
  [key: string]: unknown;
};

type CustomRuntimeRegistryResponse = {
  models?: Record<string, unknown> | null;
  [key: string]: unknown;
};

type CustomRuntimeHealthResponse = {
  ok?: boolean;
  status?: string;
  [key: string]: unknown;
};

type SyntheticAgent = {
  id: string;
  name: string;
  role: string | null;
};

type SessionMessage = {
  role: "user" | "assistant";
  text: string;
  timestamp: number;
  /** Catatan kegagalan: tampil di chat, tetapi tidak dikirim ke model. */
  failed?: boolean;
};

type SessionRecord = {
  sessionKey: string;
  agentId: string;
  role: string | null;
  model: string | null;
  updatedAt: number | null;
  messages: SessionMessage[];
};

// Riwayat chat disimpan per akun supaya tidak hilang saat halaman dimuat ulang.
const CHATS_FILE = "chats.json";
const MAX_STORED_MESSAGES = 200;
const MAX_CONTEXT_MESSAGES = 30;

type ActiveRunRecord = {
  runId: string;
  sessionKey: string;
  controller: AbortController;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const titleCase = (value: string): string =>
  value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");

const resolveRouteProfile = (state: CustomRuntimeStateResponse | null): string | null => {
  if (!state) return null;
  if (typeof state.profileName === "string" && state.profileName.trim()) return state.profileName.trim();
  if (typeof state.registry_profile === "string" && state.registry_profile.trim()) {
    return state.registry_profile.trim();
  }
  if (typeof state.profile === "string" && state.profile.trim()) return state.profile.trim();
  return null;
};

const extractContentText = (content: unknown): string => {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") return item;
        if (isRecord(item) && typeof item.text === "string") return item.text;
        return "";
      })
      .join("")
      .trim();
  }
  return "";
};

const resolveAssistantTextFromResponse = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;
  const choices = Array.isArray(payload.choices) ? payload.choices : [];
  const first = choices[0];
  if (!isRecord(first)) return null;
  const message = isRecord(first.message) ? first.message : null;
  const direct = extractContentText(message?.content);
  if (direct) return direct;
  const text = extractContentText(first.text);
  return text || null;
};

const isAbortLikeError = (error: unknown, controller?: AbortController | null): boolean => {
  if (controller?.signal.aborted) return true;
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
};

const normalizeModelChoices = (registry: CustomRuntimeRegistryResponse | null): string[] => {
  if (!registry || !isRecord(registry.models)) return [];
  return Object.keys(registry.models).map((value) => value.trim()).filter(Boolean);
};

const resolveOptionalString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const resolveDefaultModelId = (
  state: CustomRuntimeStateResponse | null,
  modelChoices: string[]
): string | null => {
  return (
    resolveOptionalString(state?.identity?.model_id) ??
    resolveOptionalString(state?.runtime?.active_model) ??
    modelChoices[0] ??
    null
  );
};

const buildIdentityAgent = (
  state: CustomRuntimeStateResponse | null,
  runtimeName: string
): SyntheticAgent | null => {
  const name = resolveOptionalString(state?.identity?.name);
  const role = resolveOptionalString(state?.identity?.role) ?? "assistant";
  const lane = resolveOptionalString(state?.identity?.lane);
  if (!name && !lane && !role) return null;
  return {
    id: lane ?? role ?? "main",
    name: name ?? titleCase(lane ?? runtimeName),
    role,
  };
};

const buildChatFailureMessage = (
  statusCode: number,
  responseText: string,
  health: CustomRuntimeHealthResponse | null
): string => {
  const trimmed = responseText.trim();
  if (trimmed) return trimmed;
  const healthStatus = resolveOptionalString(health?.status);
  if (healthStatus) {
    return `Custom runtime chat failed (${statusCode}). Runtime health is ${healthStatus}.`;
  }
  return `Custom runtime chat failed (${statusCode}).`;
};

const buildSyntheticAgents = (
  state: CustomRuntimeStateResponse | null,
  runtimeName: string
): SyntheticAgent[] => {
  if (Array.isArray(state?.agents) && state.agents.length > 0) {
    return state.agents.map((agent) => ({ id: agent.id, name: agent.name, role: agent.role ?? null }));
  }
  const active = isRecord(state?.active) ? state.active : null;
  if (active) {
    const agents: SyntheticAgent[] = [];
    for (const [roleKey, value] of Object.entries(active)) {
      const role = roleKey.trim();
      if (!role) continue;
      const hasModels =
        (typeof value === "string" && value.trim()) ||
        (Array.isArray(value) && value.some((entry) => typeof entry === "string" && entry.trim()));
      if (!hasModels) continue;
      agents.push({
        id: role,
        name: titleCase(role),
        role,
      });
    }
    if (agents.length > 0) {
      return agents;
    }
  }
  const identityAgent = buildIdentityAgent(state, runtimeName);
  if (identityAgent) {
    return [identityAgent];
  }
  return [
    {
      id: "main",
      name: runtimeName,
      role: "assistant",
    },
  ];
};

export class CustomRuntimeProvider implements RuntimeProvider {
  readonly id: RuntimeProviderId;
  readonly label: string;
  readonly capabilities = CUSTOM_RUNTIME_CAPABILITIES;
  readonly metadata;
  private readonly baseUrl: string;
  private readonly sessions = new Map<string, SessionRecord>();
  private sessionsLoaded: Promise<void> | null = null;
  private readonly activeRunsByRunId = new Map<string, ActiveRunRecord>();
  private readonly activeRunIdBySessionKey = new Map<string, string>();
  private readonly delegationHandlers = new Set<(event: DelegationEvent) => void>();

  constructor(
    readonly client: GatewayClient,
    runtimeUrl: string,
    options?: {
      id?: Extract<RuntimeProviderId, "custom" | "local" | "claw3d">;
      label?: string;
      runtimeName?: string;
      vendor?: string | null;
      routeProfile?: string | null;
    }
  ) {
    this.id = options?.id ?? "custom";
    this.label = options?.label ?? "Custom";
    this.baseUrl = normalizeCustomBaseUrl(runtimeUrl);
    this.metadata = {
      id: this.id,
      label: this.label,
      runtimeName: options?.runtimeName ?? `${this.label} Runtime`,
      vendor: options?.vendor ?? null,
      routeProfile: options?.routeProfile ?? this.id,
    };
  }

  connect(options: GatewayConnectOptions): Promise<void> {
    return this.client.connect(options);
  }

  disconnect(): void {
    this.client.disconnect();
  }

  private loadSessions(): Promise<void> {
    this.sessionsLoaded ??= hydrateState()
      .then(() => {
        const stored = JSON.parse(readFile(CHATS_FILE) || "[]") as SessionRecord[];
        for (const session of stored) {
          // Halaman ditutup sebelum jawabannya datang. Yang masih baru mungkin sedang dikerjakan di tab lain.
          const last = session.messages.at(-1);
          if (last?.role === "user" && Date.now() - (last.timestamp ?? 0) > STALE_MS) {
            session.messages.push({ role: "assistant", text: "Error: Tidak ada jawaban. Kirim lagi bila masih perlu.", timestamp: last.timestamp, failed: true });
          }
          if (!this.sessions.has(session.sessionKey)) this.sessions.set(session.sessionKey, session);
        }
        void blockInterruptedCards().catch((error) => console.error("[delegation]", error));
      })
      .catch((error) => {
        this.sessionsLoaded = null;
        throw error;
      });
    return this.sessionsLoaded;
  }

  /**
   * Kantor menganggap agen sedang bekerja selama pesan terakhirnya dari pengguna, jadi
   * kegagalan harus tercatat sebagai balasan. Teksnya sama dengan yang ditampilkan chat.
   */
  private recordFailure(session: SessionRecord, text: string): void {
    const timestamp = Date.now();
    session.messages.push({ role: "assistant", text, timestamp, failed: true });
    session.updatedAt = timestamp;
    this.saveSessions();
  }

  private saveSessions(): void {
    const stored = [...this.sessions.values()]
      .filter((session) => session.messages.length > 0)
      .map((session) => ({ ...session, messages: session.messages.slice(-MAX_STORED_MESSAGES) }));
    writeFile(CHATS_FILE, JSON.stringify(stored));
  }

  async call<T = unknown>(method: string, params: unknown): Promise<T> {
    await this.loadSessions();
    switch (method) {
      case "agents.list":
        return (await this.callAgentsList()) as T;
      case "sessions.list":
        return (await this.callSessionsList(params)) as T;
      case "status":
        return (await this.callStatus()) as T;
      case "models.list":
        return (await this.callModelsList()) as T;
      case "sessions.preview":
        return (await this.callSessionsPreview(params)) as T;
      case "chat.history":
        return (await this.callChatHistory(params)) as T;
      case "chat.send":
        return (await this.callChatSend(params)) as T;
      case "agents.message":
        return (await this.callAgentsMessage(params)) as T;
      case "agents.handoff":
        return (await this.callAgentsHandoff(params)) as T;
      case "chat.abort":
        return (await this.callChatAbort(params)) as T;
      case "sessions.reset":
        return (await this.callSessionsReset(params)) as T;
      case "sessions.patch":
        return (await this.callSessionsPatch(params)) as T;
      case "agent.wait":
        return (await this.callAgentWait(params)) as T;
      case "exec.approvals.get":
        return ({ file: { agents: {} } } as T);
      case "config.get":
      case "config.patch":
      case "config.set":
        throw new Error(`Custom runtime does not support ${method}.`);
      default:
        throw new Error(`Custom runtime does not implement ${method}.`);
    }
  }

  onStatus(handler: (status: GatewayStatus) => void): () => void {
    return this.client.onStatus(handler);
  }

  onGap(handler: (info: GatewayGapInfo) => void): () => void {
    return this.client.onGap(handler);
  }

  onEvent(handler: (event: EventFrame) => void): () => void {
    return this.client.onEvent(handler);
  }

  onDelegation(handler: (event: DelegationEvent) => void): () => void {
    this.delegationHandlers.add(handler);
    return () => this.delegationHandlers.delete(handler);
  }

  onRuntimeEvent(): () => void {
    return () => {};
  }

  async fetchHealth(): Promise<CustomRuntimeHealthResponse> {
    return this.fetchJson<CustomRuntimeHealthResponse>("/health");
  }

  async fetchState(): Promise<CustomRuntimeStateResponse> {
    return this.fetchJson<CustomRuntimeStateResponse>("/state");
  }

  async fetchRegistry(): Promise<CustomRuntimeRegistryResponse> {
    return this.fetchJson<CustomRuntimeRegistryResponse>("/registry");
  }

  async describeRuntime() {
    const [health, state, registry] = await Promise.all([
      this.fetchHealth().catch(() => null),
      this.fetchState().catch(() => null),
      this.fetchRegistry().catch(() => null),
    ]);

    const routeProfile = resolveRouteProfile(state);
    const runtimeName =
      typeof state?.runtime?.name === "string" && state.runtime.name.trim()
        ? state.runtime.name.trim()
        : this.metadata.runtimeName;
    const runtimeVersion =
      typeof state?.runtime?.version === "string" && state.runtime.version.trim()
        ? state.runtime.version.trim()
        : null;
    const vendor =
      typeof state?.runtime?.vendor === "string" && state.runtime.vendor.trim()
        ? state.runtime.vendor.trim()
        : null;

    return {
      metadata: {
        ...this.metadata,
        runtimeName,
        runtimeVersion,
        vendor,
        routeProfile,
      },
      health,
      state,
      registry,
    };
  }

  private async callAgentsList() {
    const descriptor = await this.describeRuntime();
    const runtimeName = descriptor.metadata.runtimeName ?? this.metadata.runtimeName ?? "Custom Runtime";
    const agents = buildSyntheticAgents(descriptor.state, runtimeName);
    return {
      defaultId: agents[0]?.id ?? "main",
      mainKey: "main",
      scope: "custom",
      agents: agents.map((agent) => ({
        id: agent.id,
        name: agent.name,
        role: agent.role,
      })),
    };
  }

  private async callSessionsList(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const agentId = typeof params.agentId === "string" ? params.agentId.trim() : "";
    const descriptor = await this.describeRuntime();
    const modelChoices = normalizeModelChoices(descriptor.registry);
    const sessions = agentId
      ? [this.ensureSession(buildAgentMainSessionKey(agentId, "main"), agentId, resolveDefaultModelId(descriptor.state, modelChoices))]
      : [...this.sessions.values()];
    return {
      sessions: sessions.map((session) => ({
        key: session.sessionKey,
        updatedAt: session.updatedAt,
        displayName: session.agentId,
        origin: {
          label: descriptor.metadata.runtimeName ?? "Custom Runtime",
          provider: "custom",
        },
        modelProvider: "custom",
        model: session.model,
      })),
    };
  }

  private async callStatus() {
    return {
      sessions: {
        recent: [...this.sessions.values()].map((session) => ({
          key: session.sessionKey,
          updatedAt: session.updatedAt,
        })),
        byAgent: [...this.sessions.values()].map((session) => ({
          agentId: session.agentId,
          recent: [
            {
              key: session.sessionKey,
              updatedAt: session.updatedAt,
            },
          ],
        })),
      },
    };
  }

  private async callModelsList() {
    const descriptor = await this.describeRuntime();
    const modelIds = normalizeModelChoices(descriptor.registry);
    return {
      models: modelIds.map((id) => ({
        id,
        name: id,
        provider: "custom",
      })),
    };
  }

  private async callSessionsPreview(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const keys = Array.isArray(params.keys)
      ? params.keys.filter((value): value is string => typeof value === "string")
      : [];
    return {
      ts: Date.now(),
      previews: keys.map((key) => {
        const session = this.sessions.get(key) ?? null;
        const items = session
          ? session.messages.slice(-8).map((message) => ({
              role: message.role,
              text: message.text,
              timestamp: message.timestamp,
            }))
          : [];
        return {
          key,
          status: items.length > 0 ? "ok" : "empty",
          items,
        };
      }),
    };
  }

  private async callChatHistory(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const sessionKey = typeof params.sessionKey === "string" ? params.sessionKey.trim() : "";
    if (!sessionKey) {
      throw new Error("Custom runtime requires sessionKey for chat.history.");
    }
    const session = this.sessions.get(sessionKey) ?? null;
    return {
      sessionKey,
      messages: (session?.messages ?? []).map((message) => ({
        role: message.role,
        content: message.text,
        timestamp: message.timestamp,
      })),
    };
  }

  private async callChatSend(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const sessionKey = typeof params.sessionKey === "string" ? params.sessionKey.trim() : "";
    const message = typeof params.message === "string" ? params.message.trim() : "";
    const runId = typeof params.idempotencyKey === "string" ? params.idempotencyKey.trim() : "";
    if (!sessionKey || !message) {
      throw new Error("Custom runtime requires sessionKey and message for chat.send.");
    }
    const agentId = parseAgentIdFromSessionKey(sessionKey) ?? "main";
    const descriptor = await this.describeRuntime();
    const modelChoices = normalizeModelChoices(descriptor.registry);
    const session = this.ensureSession(
      sessionKey,
      agentId,
      resolveDefaultModelId(descriptor.state, modelChoices)
    );
    const resolvedRole =
      session.role ??
      resolveOptionalString(descriptor.state?.identity?.role) ??
      undefined;
    const resolvedLane =
      resolveOptionalString(descriptor.state?.identity?.lane) ??
      session.role ??
      undefined;
    const controller = new AbortController();
    if (runId) {
      const activeRun: ActiveRunRecord = { runId, sessionKey, controller };
      this.activeRunsByRunId.set(runId, activeRun);
      this.activeRunIdBySessionKey.set(sessionKey, runId);
    }
    const userTimestamp = Date.now();
    session.messages.push({
      role: "user",
      text: message,
      timestamp: userTimestamp,
    });
    session.updatedAt = userTimestamp;
    this.saveSessions();

    try {
      const messages = session.messages.filter((entry) => !entry.failed).slice(-MAX_CONTEXT_MESSAGES).map((entry) => ({
        role: entry.role,
        content: entry.text,
      }));
      const body = {
        model: session.model ?? undefined,
        stream: false,
        role: resolvedRole,
        lane: resolvedLane,
        conversation_id: sessionKey,
        session_id: sessionKey,
        messages,
      };
      const payload = await this.requestCompletion(body, controller.signal);
      const tasks = parseDelegation(payload);
      const assistantText = tasks.length
        ? await this.delegate({
            tasks,
            coordinatorId: agentId,
            runId,
            body,
            signal: controller.signal,
            agents: buildSyntheticAgents(descriptor.state, this.metadata.runtimeName ?? ""),
          })
        : resolveAssistantTextFromResponse(payload);
      if (!assistantText) {
        throw new Error("Custom runtime returned an empty assistant response.");
      }
      const assistantTimestamp = Date.now();
      session.messages.push({
        role: "assistant",
        text: assistantText,
        timestamp: assistantTimestamp,
      });
      session.updatedAt = assistantTimestamp;
      this.saveSessions();
      return {
        status: "completed",
        runId: runId || null,
        text: assistantText,
      };
    } catch (error) {
      if (isAbortLikeError(error, controller)) {
        this.recordFailure(session, "Dihentikan.");
        return {
          status: "aborted",
          runId: runId || null,
        };
      }
      const health = await this.fetchHealth().catch(() => null);
      const failure = buildChatFailureMessage(
        502,
        error instanceof Error ? error.message : String(error),
        health
      );
      this.recordFailure(session, `Error: ${failure}`);
      throw new Error(failure);
    } finally {
      if (runId) {
        this.activeRunsByRunId.delete(runId);
        const activeSessionRunId = this.activeRunIdBySessionKey.get(sessionKey);
        if (activeSessionRunId === runId) {
          this.activeRunIdBySessionKey.delete(sessionKey);
        }
      }
    }
  }

  private requestCompletion(body: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
    return requestCustomRuntime({
      runtimeUrl: this.baseUrl,
      pathname: "/v1/chat/completions",
      method: "POST",
      signal,
      body,
    });
  }

  /** Jalankan tugas dari Koordinator di agen masing-masing, lalu minta Koordinator merangkum. */
  private async delegate(params: {
    tasks: DelegatedTask[];
    coordinatorId: string;
    runId: string;
    body: Record<string, unknown>;
    signal: AbortSignal;
    agents: SyntheticAgent[];
  }): Promise<string | null> {
    const { tasks, signal } = params;
    const emit = (event: DelegationEvent) => this.delegationHandlers.forEach((handler) => handler(event));
    const agentName = (agentId: string) =>
      params.agents.find((agent) => agent.id === agentId)?.name ?? agentId;
    const onProgress = (text: string) =>
      emit({ type: "progress", agentId: params.coordinatorId, runId: params.runId, text });
    const results = await runDelegation({
      tasks,
      signal,
      agentName,
      onProgress,
      onEvent: (event) => {
        if (event.type === "end" && event.error) {
          this.recordFailure(this.ensureSession(event.sessionKey, event.agentId, null), `Error: ${event.error}`);
        }
        emit(event);
      },
      runAgent: (task, message, sessionKey) => this.runDelegatedTask(task, message, sessionKey, signal),
    });
    signal.throwIfAborted();
    try {
      const text = resolveAssistantTextFromResponse(
        await this.requestCompletion({ ...params.body, results }, signal)
      );
      if (text) return text;
      throw new Error("jawaban kosong");
    } catch (error) {
      if (isAbortLikeError(error)) throw error;
      // Hasil tim jangan sampai hilang hanya karena rangkumannya gagal.
      const reason = error instanceof Error ? error.message : String(error);
      return [
        `Koordinator gagal merangkum (${reason}). Ini hasil tiap anggota apa adanya.`,
        ...results.map(
          (result) =>
            `### ${agentName(result.agentId)}: ${result.title}\n\n${result.text ?? `Gagal: ${result.error}`}`
        ),
      ].join("\n\n");
    }
  }

  private async runDelegatedTask(
    task: DelegatedTask,
    message: string,
    sessionKey: string,
    signal: AbortSignal
  ): Promise<string> {
    const session = this.ensureSession(sessionKey, task.agentId, null);
    const record = (role: SessionMessage["role"], text: string) => {
      session.updatedAt = Date.now();
      session.messages.push({ role, text, timestamp: session.updatedAt });
      this.saveSessions();
    };
    const request = delegatedMessageText(task);
    const latest = session.messages.at(-1);
    // Saat diulang, tugasnya sudah tercatat.
    if (latest?.role !== "user" || latest.text !== request) record("user", request);
    // Hanya tugasnya yang dikirim, bukan riwayat chat agen itu dengan pengguna.
    const payload = await this.requestCompletion(
      {
        model: session.model ?? undefined,
        stream: false,
        session_id: sessionKey,
        messages: [{ role: "user", content: message }],
      },
      signal
    );
    const text = resolveAssistantTextFromResponse(payload);
    if (!text) throw new Error("Agen tidak memberi jawaban.");
    record("assistant", text);
    return text;
  }

  private async callAgentsMessage(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const targetAgentId =
      typeof params.targetAgentId === "string" ? params.targetAgentId.trim() : "";
    const message = typeof params.message === "string" ? params.message.trim() : "";
    const sourceAgentId =
      typeof params.sourceAgentId === "string" ? params.sourceAgentId.trim() : "";
    const sourceLabel =
      typeof params.sourceLabel === "string" ? params.sourceLabel.trim() : "";
    const mode =
      params.mode === "interval" || params.mode === "direct" ? params.mode : "direct";
    const cadenceHint =
      typeof params.cadenceHint === "string" ? params.cadenceHint.trim() : "";
    return this.callChatSend({
      sessionKey: buildAgentMainSessionKey(targetAgentId, "main"),
      message: buildDirectedAgentMessageInstruction({
        targetAgentId,
        message,
        sourceAgentId,
        sourceLabel,
        mode,
        cadenceHint,
      }),
      idempotencyKey:
        typeof params.idempotencyKey === "string" ? params.idempotencyKey.trim() : undefined,
    });
  }

  private async callAgentsHandoff(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const targetAgentId =
      typeof params.targetAgentId === "string" ? params.targetAgentId.trim() : "";
    const task = typeof params.task === "string" ? params.task.trim() : "";
    const sourceAgentId =
      typeof params.sourceAgentId === "string" ? params.sourceAgentId.trim() : "";
    const sourceLabel =
      typeof params.sourceLabel === "string" ? params.sourceLabel.trim() : "";
    const context =
      typeof params.context === "string" ? params.context.trim() : "";
    const acceptanceCriteria =
      typeof params.acceptanceCriteria === "string"
        ? params.acceptanceCriteria.trim()
        : "";
    const deliverables = Array.isArray(params.deliverables)
      ? params.deliverables.filter((entry): entry is string => typeof entry === "string")
      : [];
    return this.callChatSend({
      sessionKey: buildAgentMainSessionKey(targetAgentId, "main"),
      message: buildAgentHandoffInstruction({
        targetAgentId,
        task,
        sourceAgentId,
        sourceLabel,
        context,
        acceptanceCriteria,
        deliverables,
      }),
      idempotencyKey:
        typeof params.idempotencyKey === "string" ? params.idempotencyKey.trim() : undefined,
    });
  }

  private async callChatAbort(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const runId = typeof params.runId === "string" ? params.runId.trim() : "";
    const sessionKey = typeof params.sessionKey === "string" ? params.sessionKey.trim() : "";
    const targetRunId = runId || (sessionKey ? this.activeRunIdBySessionKey.get(sessionKey) ?? "" : "");
    if (!targetRunId) {
      return { ok: true };
    }
    const activeRun = this.activeRunsByRunId.get(targetRunId) ?? null;
    activeRun?.controller.abort();
    this.activeRunsByRunId.delete(targetRunId);
    if (activeRun?.sessionKey) {
      const activeSessionRunId = this.activeRunIdBySessionKey.get(activeRun.sessionKey);
      if (activeSessionRunId === targetRunId) {
        this.activeRunIdBySessionKey.delete(activeRun.sessionKey);
      }
    }
    return { ok: true };
  }

  private async callSessionsReset(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const key = typeof params.key === "string" ? params.key.trim() : "";
    if (!key) {
      throw new Error("Custom runtime requires key for sessions.reset.");
    }
    this.sessions.delete(key);
    this.saveSessions();
    const activeRunId = this.activeRunIdBySessionKey.get(key);
    if (activeRunId) {
      this.activeRunsByRunId.get(activeRunId)?.controller.abort();
      this.activeRunsByRunId.delete(activeRunId);
      this.activeRunIdBySessionKey.delete(key);
    }
    return { ok: true };
  }

  private async callSessionsPatch(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const key = typeof params.key === "string" ? params.key.trim() : "";
    if (!key) {
      throw new Error("Custom runtime requires key for sessions.patch.");
    }
    // Custom runtimes have no thinking-level or exec settings, so only the model is kept. Studio sends
    // model keys as "custom/<id>"; the runtime expects the bare id on the next chat completion.
    const model =
      typeof params.model === "string" ? params.model.trim().replace(/^custom\//, "") : "";
    if (model) {
      this.ensureSession(key, parseAgentIdFromSessionKey(key) ?? "main", model).model = model;
    }
    const session = this.sessions.get(key);
    return {
      ok: true as const,
      key,
      ...(session?.model ? { resolved: { modelProvider: "custom", model: session.model } } : {}),
    };
  }

  private async callAgentWait(rawParams: unknown) {
    const params = isRecord(rawParams) ? rawParams : {};
    const runId = typeof params.runId === "string" ? params.runId.trim() : "";
    return {
      status: runId && this.activeRunsByRunId.has(runId) ? "running" : "done",
    };
  }

  private ensureSession(sessionKey: string, agentId: string, model: string | null): SessionRecord {
    const existing = this.sessions.get(sessionKey);
    if (existing) return existing;
    const session: SessionRecord = {
      sessionKey,
      agentId,
      role: agentId || null,
      model,
      updatedAt: null,
      messages: [],
    };
    this.sessions.set(sessionKey, session);
    return session;
  }

  private async fetchJson<T = unknown>(pathname: string): Promise<T> {
    return fetchCustomRuntimeJson<T>(this.baseUrl, pathname);
  }
}

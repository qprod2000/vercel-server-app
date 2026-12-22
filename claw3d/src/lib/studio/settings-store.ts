import { hubRuntimeUrl } from "@/hub/config";
import fs from "@/hub/fs";

import {
  defaultStudioSettings,
  mergeStudioSettings,
  normalizeStudioSettings,
  type StudioGatewaySettings,
  type StudioSettings,
  type StudioSettingsPatch,
} from "@/lib/studio/settings";

// CloudHub: setelan disimpan per akun di database (lihat src/hub/state.ts), dan
// runtime bawaannya selalu runtime CloudHub (OpenRouter), bukan gateway lokal.
const SETTINGS_FILENAME = "settings.json";

export const loadLocalGatewayDefaults = (): StudioGatewaySettings => {
  const profile = { url: hubRuntimeUrl(), token: "" };
  return { ...profile, adapterType: "custom", profiles: { custom: profile } };
};

export const loadStudioSettings = (): StudioSettings => {
  const settingsPath = SETTINGS_FILENAME;
  if (!fs.existsSync(settingsPath)) {
    const defaults = defaultStudioSettings();
    const gateway = loadLocalGatewayDefaults();
    return gateway ? { ...defaults, gateway } : defaults;
  }
  const raw = fs.readFileSync(settingsPath);
  const parsed = JSON.parse(raw) as unknown;
  const settings = normalizeStudioSettings(parsed);
  if (!settings.gateway?.token) {
    const gateway = loadLocalGatewayDefaults();
    if (gateway) {
      return {
        ...settings,
        gateway: settings.gateway?.url?.trim()
          ? {
              url: settings.gateway.url.trim(),
              token: gateway.token,
              adapterType: settings.gateway.adapterType,
            }
          : gateway,
      };
    }
  }
  return settings;
};

export const saveStudioSettings = (next: StudioSettings) => {
  const settingsPath = SETTINGS_FILENAME;
  fs.writeFileSync(settingsPath, JSON.stringify(next, null, 2));
};

export const applyStudioSettingsPatch = (patch: StudioSettingsPatch): StudioSettings => {
  const current = loadStudioSettings();
  const next = mergeStudioSettings(current, patch);
  saveStudioSettings(next);
  return next;
};

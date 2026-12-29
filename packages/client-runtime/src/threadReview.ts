import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import {
  defaultInstanceIdForDriver,
  ProviderDriverKind,
} from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { isProviderSnapshotPickerReady } from "./state/providerInstanceDisplay.ts";
import { msg } from "gt-i18n";
import { scopedThreadKey } from "./environment/scoped.ts";

export const REVIEW_WITH = msg("Review with");
export const REVIEW_PROMPT =
  "Independently review the latest work in the parent conversation against the user's request. " +
  "Use the conversation and inspect relevant files or diffs as needed. Do not edit files, run commands that change state, or publish anything. " +
  "Report concrete issues in order of severity, with evidence and file locations where applicable. " +
  "If you find no issues, say so and mention any gaps in verification.";

// oxlint-disable t3code/no-untranslated-copy -- Model names and version numbers are the same across locales.
const REVIEWERS = [
  { label: "Opus 5.6", driver: ProviderDriverKind.make("claudeAgent"), model: "claude-opus-5-6" },
  { label: "Gemini Neon", driver: ProviderDriverKind.make("cursor"), model: "gemini-4-neon" },
] as const;
// oxlint-enable t3code/no-untranslated-copy

/** Only offer exact matches in the client's visible catalog. Prefer the thread's
 * account, then the driver's default account, without duplicating a button. */
export function reviewOptions(
  providers: readonly ServerProvider[] | undefined,
  options: readonly { readonly selection: ModelSelection }[],
  current: ModelSelection | null,
) {
  const choices = REVIEWERS.map(({ label, driver, model }) => {
    const matches = options.filter(({ selection }) => {
      if (selection.model !== model) return false;
      const provider = providers?.find((p) => p.instanceId === selection.instanceId);
      if (provider?.driver !== driver) return false;
      const subProvider = provider.models.find((item) => item.slug === model)?.subProvider;
      return (
        !provider.subProviders?.some(
          (group) => group.name === subProvider && group.unavailableReason !== undefined,
        ) &&
        provider.availability !== "unavailable" &&
        isProviderSnapshotPickerReady(provider) &&
        provider.supportedRuntimeModes?.includes("approval-required") !== false &&
        !provider.updateRequiredModels?.some((item) => item.slug === model)
      );
    });
    const match =
      matches.find((item) => item.selection.instanceId === current?.instanceId) ??
      matches.find((item) => item.selection.instanceId === defaultInstanceIdForDriver(driver)) ??
      matches[0];
    return { label, driver, selection: match?.selection ?? null };
  });
  return choices.some((choice) => choice.selection) ? choices : [];
}

function reviewRequest(modelSelection: ModelSelection) {
  return {
    message: { text: REVIEW_PROMPT, titleSeed: "Review", attachments: [], draftAttachments: [] },
    settings: { modelSelection, runtimeMode: "approval-required" as const },
  };
}

// Claim the parent before the first await. Two quick picks must not start two paid turns.
const starting = new Set<string>();
export async function startThreadReview(
  source: ScopedThreadRef,
  model: ModelSelection,
  send: (review: ReturnType<typeof reviewRequest>) => Promise<unknown>,
) {
  const key = scopedThreadKey(source);
  if (starting.has(key)) return;
  starting.add(key);
  try {
    await send(reviewRequest(model));
  } finally {
    starting.delete(key);
  }
}

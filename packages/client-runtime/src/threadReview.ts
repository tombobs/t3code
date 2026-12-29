import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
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

// Take the client's visible model list as the starting point. A review must never
// fall back to a provider's less restrictive permission mode.
export function reviewModelFilter(provider: ServerProvider) {
  if (
    provider.availability === "unavailable" ||
    !isProviderSnapshotPickerReady(provider) ||
    provider.supportedRuntimeModes?.includes("approval-required") === false
  )
    return null;
  const blocked = new Set(provider.updateRequiredModels?.map((model) => model.slug));
  const unavailable = new Set(
    provider.subProviders
      ?.filter((group) => group.unavailableReason !== undefined)
      .map((group) => group.name),
  );
  if (unavailable.size > 0) {
    for (const model of provider.models) {
      if (model.subProvider && unavailable.has(model.subProvider)) blocked.add(model.slug);
    }
  }
  return (slug: string) => !blocked.has(slug);
}

/** The native menus use each client's existing project and visibility filters. */
export function reviewOptions<T extends { readonly selection: ModelSelection }>(
  providers: readonly ServerProvider[] | undefined,
  options: readonly T[],
) {
  const eligible = new Map(
    providers?.map((provider) => [provider.instanceId, reviewModelFilter(provider)]),
  );
  return options.filter(({ selection }) => eligible.get(selection.instanceId)?.(selection.model));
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

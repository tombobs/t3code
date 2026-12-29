import { REVIEW_WITH, reviewOptions } from "@t3tools/client-runtime/thread-review";
import {
  isManagedDriverAllowed,
  type ManagedPolicySummary,
} from "@t3tools/contracts/managedPolicy";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { UnifiedSettings } from "@t3tools/contracts/settings";
import { msg, useMessages } from "gt-react";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { getAppModelOptionsForInstance } from "../../modelSelection";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { ProviderInstanceIcon } from "./ProviderInstanceIcon";

export function ThreadReviewOffer(props: {
  entries: readonly ProviderInstanceEntry[];
  settings: UnifiedSettings;
  policy: ManagedPolicySummary | undefined;
  current: ModelSelection;
  onReview: (selection: ModelSelection) => void;
}) {
  const m = useMessages();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const choices = reviewOptions(
    props.entries.map((entry) => entry.snapshot),
    props.entries.flatMap((entry) => {
      if (!entry.enabled || !isManagedDriverAllowed(props.policy, entry.driverKind)) return [];
      return getAppModelOptionsForInstance(props.settings, entry).flatMap((model) =>
        model.isUnavailable
          ? []
          : [{ selection: { instanceId: entry.instanceId, model: model.slug } }],
      );
    }),
    props.current,
  );
  if (!choices.length) return null;
  return (
    <div
      className="@container/review mb-2 flex min-w-0 items-center gap-2 pl-1"
      role="group"
      aria-label={m(REVIEW_WITH)}
    >
      <span className="min-w-0 truncate text-xs text-muted-foreground">{m(REVIEW_WITH)}</span>
      {choices.map(({ label, driver, selection }) => (
        <SharedTooltipTrigger
          key={driver}
          label={selection ? label : m(msg("Unavailable"))}
          render={
            <Button
              size="compact-pill"
              variant="outline"
              aria-label={label}
              disabled={!selection}
              onClick={() => {
                if (selection) props.onReview(selection);
              }}
            />
          }
        >
          <ProviderInstanceIcon driverKind={driver} displayName={label} size="compact" />
          <span className="@max-[23rem]/review:hidden">{label}</span>
        </SharedTooltipTrigger>
      ))}
      <Button
        size="icon-xs"
        variant="ghost-muted"
        aria-label={m(msg("Dismiss"))}
        onClick={() => setDismissed(true)}
      >
        <XIcon />
      </Button>
    </div>
  );
}

import { REVIEW_WITH, reviewModelFilter } from "@t3tools/client-runtime/thread-review";
import {
  isManagedDriverAllowed,
  type ManagedPolicySummary,
} from "@t3tools/contracts/managedPolicy";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { UnifiedSettings } from "@t3tools/contracts/settings";
import { useMessages } from "gt-react";
import { ChevronDownIcon, FileSearchIcon } from "lucide-react";
import { getAppModelOptionsForInstance } from "../../modelSelection";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { Button } from "../ui/button";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { ProviderInstanceIcon } from "./ProviderInstanceIcon";
import { getDisplayModelName } from "./providerIconUtils";

export function ThreadReviewMenu(props: {
  entries: readonly ProviderInstanceEntry[];
  settings: UnifiedSettings;
  policy: ManagedPolicySummary | undefined;
  onReview: (selection: ModelSelection) => void;
}) {
  const m = useMessages();
  const groups = props.entries.flatMap((entry) => {
    if (!entry.enabled || !isManagedDriverAllowed(props.policy, entry.driverKind)) return [];
    const eligible = reviewModelFilter(entry.snapshot);
    if (!eligible) return [];
    const models = getAppModelOptionsForInstance(props.settings, entry).filter(
      (model) => !model.isUnavailable && eligible(model.slug),
    );
    return models.length ? [{ entry, models }] : [];
  });
  if (!groups.length) return null;
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost-muted" size="compact" aria-label={m(REVIEW_WITH)} />}
      >
        <FileSearchIcon />
        <span className="hidden sm:inline">{m(REVIEW_WITH)}</span>
        <ChevronDownIcon />
      </MenuTrigger>
      <MenuPopup align="end" width="content">
        {groups.map(({ entry, models }) => (
          <MenuGroup key={entry.instanceId}>
            <MenuGroupLabel>
              <span className="flex items-center gap-2">
                <ProviderInstanceIcon
                  driverKind={entry.driverKind}
                  displayName={entry.displayName}
                  size="compact"
                />
                {entry.displayName}
              </span>
            </MenuGroupLabel>
            {models.map((model) => (
              <MenuItem
                key={model.slug}
                onClick={() => props.onReview({ instanceId: entry.instanceId, model: model.slug })}
              >
                {getDisplayModelName(model)}
              </MenuItem>
            ))}
          </MenuGroup>
        ))}
      </MenuPopup>
    </Menu>
  );
}

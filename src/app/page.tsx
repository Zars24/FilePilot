import { ViewTransition } from "react";
import { Workspace } from "@/components/workspace/workspace";
import { WorkspaceProvider } from "@/components/workspace/workspace-provider";

// Directional page transitions (blueprint §5.4). `transitionTypes` on the tool
// links decides the direction; the header is anchored by CSS so only the content
// slides. Card titles carry a matching view-transition-name for the morph.
const transitions = {
  enter: { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" },
  exit: { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" },
} as const;

export default function Home() {
  return (
    <ViewTransition {...transitions} default="none">
      <WorkspaceProvider>
        <Workspace />
      </WorkspaceProvider>
    </ViewTransition>
  );
}

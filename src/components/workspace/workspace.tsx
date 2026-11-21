"use client";

import { Hero } from "@/components/workspace/hero";
import { FeaturedTools } from "@/components/workspace/featured-tools";
import { ToolCatalog } from "@/components/workspace/tool-catalog";
import { Reveal } from "@/components/ui/reveal";

// The landing workspace: hero, an editorial "start here" strip, and the full
// catalog. All client components read copy from the active dictionary and filter
// state from the workspace provider.
export function Workspace() {
  return (
    <div className="flex flex-col gap-16">
      <Hero />
      <Reveal>
        <FeaturedTools />
      </Reveal>
      <Reveal>
        <ToolCatalog />
      </Reveal>
    </div>
  );
}

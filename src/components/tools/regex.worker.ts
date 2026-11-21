// Runs user-supplied regex off the main thread. A pattern that backtracks
// forever blocks this worker only; the page terminates it after the budget.
import { runRegex, type RegexRequest } from "@/features/data/regex-worker";

self.onmessage = (event: MessageEvent<RegexRequest>) => {
  (self as unknown as Worker).postMessage(runRegex(event.data));
};
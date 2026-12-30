import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { expect, it } from "vitest";
import { teamSubagents } from "../server/team";
import { teamSubagentsRpc } from "../shared/rpc";

it("reads the last 200 timeline items of the agent and returns only its sub-agents", async () => {
  const calls: unknown[] = [];
  const entries = [
    { timestamp: "2026-11-01T00:00:00Z", item: { type: "assistant_message", text: "x".repeat(1000) } },
    { timestamp: "2026-11-01T00:01:00Z", item: { type: "tool_call", callId: "c1", status: "running", detail: { type: "sub_agent", subAgentType: "explore", description: "Look" } } },
  ];
  const paseo = { agents: { ref: (id: string) => ({ timeline: { refetch: async (options: unknown) => { calls.push([id, options]); return { entries }; } } }) } };
  const result = await teamSubagents({ agentId: "a1" }, { paseo } as unknown as PluginHandlerContext);
  expect(calls).toEqual([["a1", { direction: "tail", limit: 200 }]]);
  expect(teamSubagentsRpc.output.parse(result)).toEqual(result);
  expect(result).toMatchObject([{ id: "c1", parentAgentId: "a1", status: "running", title: "explore", description: "Look" }]);
});

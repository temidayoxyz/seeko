import { beforeEach, describe, expect, it } from "vitest";
import { useWorkspace } from "./workspace";

describe("workspace state", () => {
  beforeEach(() => {
    useWorkspace.setState({
      projects: [],
      threads: [],
      messages: [],
      selectedProjectId: undefined,
      selectedThreadId: undefined,
      leftOpen: true,
      rightOpen: true,
      leftPinned: false,
      rightPinned: false,
      streaming: false,
      streamText: "",
      activities: [],
      approvals: [],
    });
  });

  it("keeps unpinned side panels mutually exclusive", () => {
    useWorkspace.getState().setPanels("right");
    expect(useWorkspace.getState().rightOpen).toBe(false);

    useWorkspace.getState().setPanels("right");
    expect(useWorkspace.getState().rightOpen).toBe(true);
    expect(useWorkspace.getState().leftOpen).toBe(false);
  });

  it("normalizes streamed runtime events", () => {
    const workspace = useWorkspace.getState();
    workspace.processAgentEvent({ type: "turnStarted", payload: {} });
    workspace.processAgentEvent({ type: "textDelta", payload: { delta: "Hello" } });
    workspace.processAgentEvent({ type: "textDelta", payload: { delta: " world" } });
    workspace.processAgentEvent({
      type: "commandStarted",
      payload: { item: { id: "command-1", command: "cargo check" } },
    });
    workspace.processAgentEvent({
      type: "commandFinished",
      payload: { item: { id: "command-1", status: "completed", aggregatedOutput: "ok" } },
    });
    workspace.processAgentEvent({ type: "turnCompleted", payload: {} });

    const state = useWorkspace.getState();
    expect(state.streaming).toBe(false);
    expect(state.streamText).toBe("Hello world");
    expect(state.activities).toEqual([
      expect.objectContaining({
        id: "command-1",
        status: "complete",
        detail: "ok",
      }),
    ]);
  });

  it("removes only the resolved approval", () => {
    const workspace = useWorkspace.getState();
    workspace.processAgentEvent({
      type: "approvalRequired",
      payload: { requestId: 1, method: "item/commandExecution/requestApproval" },
    });
    workspace.processAgentEvent({
      type: "approvalRequired",
      payload: { requestId: 2, method: "item/fileChange/requestApproval" },
    });

    workspace.resolveApproval(1);

    expect(useWorkspace.getState().approvals.map((approval) => approval.requestId)).toEqual([2]);
  });
});

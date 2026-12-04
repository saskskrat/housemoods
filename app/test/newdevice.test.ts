import { describe, expect, test } from "bun:test";
import { executeStepsConcurrently } from "../../src/plan";
import type { PlanStep } from "../../src/types";
import { Engine } from "../src/engine";
import { Store } from "../src/store";
import { FakeHass, tmpDir, xmas } from "./helpers";

describe("a device added while the holiday is already active", () => {
  test("is snapshotted on the next activate and turned back off by revert", async () => {
    const store = new Store(tmpDir());
    store.saveConfig({ holidays: [xmas()] });
    const hass = new FakeHass();
    hass.set("light.tree", "off");
    const engine = new Engine(hass, store);
    await engine.activate("christmas", { music: false });
    expect(store.state.snapshots.christmas?.map((e) => e.entity)).toEqual(["light.tree"]);

    // The user adds a smart switch to the holiday mid-season, then activates again.
    hass.set("switch.christmas_lights", "off");
    const h = xmas();
    h.devices.push({ entity: "switch.christmas_lights", behavior: "on" });
    store.saveConfig({ holidays: [h] });
    const act = await engine.activate("christmas", { music: false });
    expect(act.results[0]?.message).toContain("added switch.christmas_lights");
    expect(hass.states["switch.christmas_lights"]?.state).toBe("on");

    const rev = await engine.revert("christmas");
    expect(rev.ok).toBe(true);
    expect(hass.states["switch.christmas_lights"]?.state).toBe("off");
    expect(hass.states["light.tree"]?.state).toBe("off");
  });
});

describe("executeStepsConcurrently", () => {
  const step = (label: string, requires?: string): PlanStep => ({
    label, entity: `switch.${label}`, domain: "switch", service: "turn_on", data: {}, target: { entity_id: `switch.${label}` },
    ...(requires ? { requires } : {}),
  });

  test("starts every independent step before any finishes, and keeps plan order in results", async () => {
    const started: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const hass = new FakeHass();
    hass.callService = async (_d, _s, _data, target) => {
      started.push(String(target?.entity_id));
      await gate;
      return {};
    };
    const run = executeStepsConcurrently(hass, [step("a"), step("b"), step("c")]);
    await Promise.resolve();
    await Promise.resolve();
    expect(started).toEqual(["switch.a", "switch.b", "switch.c"]);
    release();
    const res = await run;
    expect(res.map((r) => r.label)).toEqual(["a", "b", "c"]);
    expect(res.every((r) => r.ok)).toBe(true);
  });

  test("a step that requires a failed step is skipped; one that requires a good step runs after it", async () => {
    const hass = new FakeHass();
    hass.failEntities.add("switch.bad");
    const res = await executeStepsConcurrently(hass, [step("bad"), step("good"), step("needsBad", "bad"), step("needsGood", "good")]);
    expect(res.map((r) => [r.label, r.ok])).toEqual([["bad", false], ["good", true], ["needsBad", false], ["needsGood", true]]);
    expect(res[2]?.message).toContain("did not succeed");
    const order = hass.calls.map((c) => c.target?.entity_id);
    expect(order.indexOf("switch.needsGood")).toBeGreaterThan(order.indexOf("switch.good"));
    expect(order).not.toContain("switch.needsBad");
  });
});

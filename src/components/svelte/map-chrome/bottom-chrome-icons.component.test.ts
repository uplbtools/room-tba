import { render, screen } from "@testing-library/svelte";
import { describe, expect, test } from "vitest";
import BottomChromeTriggersHost from "@test/components/BottomChromeTriggersHost.svelte";
import MapControlsStack from "./MapControlsStack.svelte";

/**
 * The map controls once mixed icon sizes, so neighbours looked mismatched.
 */

function kitIcon(buttonName: string) {
  const icon = screen
    .getByRole("button", { name: buttonName })
    .querySelector<HTMLElement>("[aria-hidden='true']");
  if (!icon) throw new Error(`no icon in the ${buttonName} button`);
  return icon.style;
}

describe("map control icons", () => {
  test("Layers, My location and zoom draw icons at one size", () => {
    render(BottomChromeTriggersHost);
    const layers = kitIcon("Layers").getPropertyValue("--size");
    document.body.innerHTML = "";
    render(MapControlsStack);

    for (const name of ["My location", "Zoom in", "Zoom out"]) {
      expect(kitIcon(name).getPropertyValue("--size")).toBe(layers);
    }
  });
});

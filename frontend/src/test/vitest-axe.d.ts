// vitest-axe ships types for the old global `Vi` namespace; register its matcher on vitest's own types.
import type { AxeMatchers } from "vitest-axe/matchers";

declare module "vitest" {
  interface Assertion extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}

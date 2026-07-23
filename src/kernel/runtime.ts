import type { ExecutionContext } from "../sdk/contracts.js";
import { Registry } from "./registry.js";

export class Runtime {
  constructor(private readonly registry: Registry) {}

  async invoke<I, O>(id: string, input: I, context: ExecutionContext, granted: Set<string>): Promise<O> {
    const capability = this.registry.getCapability(id);
    for (const permission of capability.requiredCapabilities) {
      if (!granted.has(permission)) throw new Error(`Permission denied: ${permission}`);
    }
    return capability.execute(input, context) as Promise<O>;
  }
}

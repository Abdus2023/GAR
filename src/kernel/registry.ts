import type { Capability, Module, ModuleManifest } from "../sdk/contracts.js";

export class Registry {
  private readonly modules = new Map<string, Module>();
  private readonly capabilities = new Map<string, Capability>();

  register(module: Module): void {
    if (this.modules.has(module.manifest.id)) throw new Error(`Module already registered: ${module.manifest.id}`);
    for (const dependency of module.manifest.dependencies) {
      if (!this.modules.has(dependency)) throw new Error(`Missing dependency: ${module.manifest.id} requires ${dependency}`);
    }
    for (const capability of module.capabilities) {
      if (!module.manifest.exports.capabilities.includes(capability.id)) throw new Error(`Capability ${capability.id} is not declared by ${module.manifest.id}`);
      if (this.capabilities.has(capability.id)) throw new Error(`Capability already registered: ${capability.id}`);
    }
    this.modules.set(module.manifest.id, module);
    for (const capability of module.capabilities) this.capabilities.set(capability.id, capability);
  }

  async activateAll(): Promise<void> {
    for (const module of this.modules.values()) await module.activate?.();
  }

  async unregister(id: string): Promise<void> {
    const module = this.modules.get(id);
    if (!module) return;
    const dependents = [...this.modules.values()].filter(candidate => candidate.manifest.dependencies.includes(id));
    if (dependents.length) throw new Error(`Cannot unload ${id}; required by ${dependents.map(candidate => candidate.manifest.id).join(", ")}`);
    await module.deactivate?.();
    this.modules.delete(id);
    for (const capability of module.capabilities) this.capabilities.delete(capability.id);
  }

  getCapability(id: string): Capability {
    const capability = this.capabilities.get(id);
    if (!capability) throw new Error(`Capability not found: ${id}`);
    return capability;
  }

  list(): { modules: ModuleManifest[]; capabilities: string[] } {
    return { modules: [...this.modules.values()].map(({ manifest }) => manifest), capabilities: [...this.capabilities.keys()] };
  }
}

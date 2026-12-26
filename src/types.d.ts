declare module "pannellum";
interface Viewer {
  on(name: string, fn: () => void): Viewer;
  destroy(): void;
  resize(): void;
  getYaw(): number;
  getPitch(): number;
  setYaw(n: number, animated?: number): void;
  getHfov(): number;
  setHfov(n: number): void;
  lookAt(pitch: number, yaw: number, hfov: number, duration: number): void;
}
interface Window {
  pannellum: {
    viewer: (el: HTMLElement, config: Record<string, unknown>) => Viewer;
  };
}

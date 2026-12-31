declare module "*.css";

// three.js r186 and addons bundle; sets globalThis.THREE.
declare module "*/three-bundle.js";

// The room script. startRoom boots the scene once the markup below is in
// the DOM and polls the server task state through the callback (get_state
// action) every second.
declare module "*/room.js" {
  export function startRoom(
    pollState: () => Promise<{
      working: boolean;
      activeCount: number;
      onAt: number;
      lastStartAt: number;
      serverNow: number;
    }>,
  ): void;
}

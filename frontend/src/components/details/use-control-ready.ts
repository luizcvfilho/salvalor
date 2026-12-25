import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function useControlReady() {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}

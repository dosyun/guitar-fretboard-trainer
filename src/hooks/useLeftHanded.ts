import { createContext, useContext } from 'react';

export const LeftHanded = createContext(false);
export function useLeftHanded() {
  return useContext(LeftHanded);
}

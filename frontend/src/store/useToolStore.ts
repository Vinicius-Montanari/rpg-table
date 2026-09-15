import { create } from 'zustand';

export type Tool = 'select' | 'fog' | 'measure' | 'ping';

interface ToolState {
  tool: Tool;
  brushRadius: number;
  setTool: (tool: Tool) => void;
  setBrushRadius: (r: number) => void;
}

export const useToolStore = create<ToolState>((set) => ({
  tool: 'select',
  brushRadius: 60,
  setTool: (tool) => set({ tool }),
  setBrushRadius: (brushRadius) => set({ brushRadius }),
}));

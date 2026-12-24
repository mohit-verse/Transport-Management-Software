import { create } from 'zustand';

interface UIState {
  sidebarHovered: boolean;
  profileDropdownOpen: boolean;
  activeOverlays: string[];
  mobileMenuOpen: boolean;
  setSidebarHovered: (hovered: boolean) => void;
  setProfileDropdownOpen: (open: boolean) => void;
  setOverlayOpen: (id: string, open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarHovered: false,
  profileDropdownOpen: false,
  activeOverlays: [],
  mobileMenuOpen: false,
  setSidebarHovered: (sidebarHovered) => set({ sidebarHovered }),
  setProfileDropdownOpen: (profileDropdownOpen) => set({ profileDropdownOpen }),
  setOverlayOpen: (id, open) =>
    set((state) => {
      const exists = state.activeOverlays.includes(id);
      if (open && !exists) {
        return { activeOverlays: [...state.activeOverlays, id] };
      }
      if (!open && exists) {
        return { activeOverlays: state.activeOverlays.filter((item) => item !== id) };
      }
      return state;
    }),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
}));

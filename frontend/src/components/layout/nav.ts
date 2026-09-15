import { MapTrifold, Scroll, Wallet, type Icon } from '@phosphor-icons/react';

export type DashboardTab = 'campanhas' | 'fichas' | 'financeiro';

export interface NavItem {
  key: DashboardTab;
  label: string;
  icon: Icon;
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'campanhas', label: 'Campanhas', icon: MapTrifold },
  { key: 'fichas', label: 'Fichas', icon: Scroll },
  { key: 'financeiro', label: 'Financeiro', icon: Wallet },
];

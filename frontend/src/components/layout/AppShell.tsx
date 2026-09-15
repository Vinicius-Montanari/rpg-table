import { useState, type ReactNode } from 'react';
import { CaretDown, DiceFive, SidebarSimple, SignOut } from '@phosphor-icons/react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { initials } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, type DashboardTab } from './nav';

const MINI_KEY = 'vtt-sidebar-mini';

function readMini(): boolean {
  try {
    return localStorage.getItem(MINI_KEY) === 'true';
  } catch {
    return false;
  }
}

interface Props {
  tab: DashboardTab;
  onTab: (tab: DashboardTab) => void;
  user: { name: string; email: string };
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({ tab, onTab, user, onLogout, children }: Props) {
  const [mini, setMini] = useState(readMini);

  function toggleMini() {
    setMini((current) => {
      const next = !current;
      try {
        localStorage.setItem(MINI_KEY, String(next));
      } catch {
        /* preferência só não é lembrada */
      }
      return next;
    });
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar: só a partir de lg. Abaixo disso, a barra inferior. */}
      <aside
        className={cn(
          'kn-sidebar relative isolate hidden shrink-0 flex-col overflow-hidden border-r border-sidebar-border/60 bg-sidebar transition-[width] duration-200 lg:flex',
          mini ? 'w-20' : 'w-[220px]',
        )}
      >
        <div className={cn('flex shrink-0 items-center pt-5 pb-4', mini ? 'justify-center px-2' : 'justify-between px-4')}>
          {mini ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleMini}
                  aria-label="Expandir menu"
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sidebar-primary/25 bg-sidebar-accent/50 text-sidebar-primary transition-colors hover:border-sidebar-primary/40"
                >
                  <DiceFive size={22} weight="duotone" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expandir menu</TooltipContent>
            </Tooltip>
          ) : (
            <>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-sidebar-border/50 bg-sidebar-accent/35 text-sidebar-primary">
                  <DiceFive size={20} weight="duotone" />
                </span>
                <span data-brand className="font-display text-sm font-semibold text-sidebar-foreground">
                  VTT
                </span>
              </div>
              <button
                type="button"
                onClick={toggleMini}
                aria-label="Compactar menu"
                className="flex h-7 w-7 items-center justify-center rounded-xl text-sidebar-foreground/40 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <SidebarSimple size={14} />
              </button>
            </>
          )}
        </div>

        <nav aria-label="Principal" className={cn('flex flex-1 flex-col gap-0.5 pb-3', mini ? 'items-center px-2' : 'px-2.5')}>
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = key === tab;
            const button = (
              <button
                key={key}
                type="button"
                onClick={() => onTab(key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center transition-all duration-150',
                  mini ? 'h-11 w-11 justify-center rounded-2xl' : 'h-11 w-full gap-3 rounded-xl px-3 text-left text-[13px]',
                  active
                    ? 'bg-sidebar-primary/15 font-medium text-sidebar-foreground shadow-[0_0_18px_hsl(var(--sidebar-ring)/0.12)]'
                    : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground',
                )}
              >
                {active && (
                  <span
                    className={cn(
                      'absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-primary shadow-[0_0_12px_hsl(var(--sidebar-ring)/0.42)]',
                      mini ? '-left-1' : 'left-0',
                    )}
                  />
                )}
                <Icon size={18} className="shrink-0" />
                {!mini && <span className="truncate">{label}</span>}
              </button>
            );
            return mini ? (
              <Tooltip key={key}>
                <TooltipTrigger asChild>{button}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : (
              button
            );
          })}
        </nav>
      </aside>

      <div className="kn-main relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="kn-page px-4 pt-4 pb-24 md:px-6 md:pt-5 lg:px-8 lg:pb-8">
            <header data-topbar className="mb-4 flex justify-end md:relative md:z-30 md:float-right md:mb-0 md:ml-6">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-2xl border border-border/40 bg-card/80 px-2 py-1.5 backdrop-blur-sm transition-colors hover:border-border"
                  >
                    <Avatar className="h-8 w-8 border border-primary/20">
                      <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">{initials(user.name)}</AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-[140px] truncate text-[12px] font-medium sm:block">{user.name}</span>
                    <CaretDown size={12} className="hidden text-muted-foreground sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onLogout} className="cursor-pointer gap-2 text-destructive focus:text-destructive">
                    <SignOut size={16} />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </header>
            {children}
          </div>
        </main>
      </div>

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-sidebar/95 backdrop-blur lg:hidden">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onTab(key)}
            aria-current={key === tab ? 'page' : undefined}
            className={cn('flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px]', key === tab ? 'text-primary' : 'text-muted-foreground')}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

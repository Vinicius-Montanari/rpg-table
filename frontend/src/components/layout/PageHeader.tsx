import type { ReactNode } from 'react';

/** Cabeçalho de página: h1 em Unbounded 24px, subtítulo e ações à direita. */
export function PageHeader({ title, description, actions, leading }: { title: string; description?: string; actions?: ReactNode; leading?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {leading && <div className="mb-2">{leading}</div>}
        <h1 className="font-display text-2xl font-semibold text-balance">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

import { Wallet } from '@phosphor-icons/react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';

export function FinanceiroPanel() {
  return (
    <div>
      <PageHeader title="Financeiro" description="Planos e pagamentos da sua conta." />
      <EmptyState icon={Wallet} title="Em breve" description="Aqui vão aparecer seu plano atual e o histórico de pagamentos." />
    </div>
  );
}

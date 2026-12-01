import { Building2 } from 'lucide-react';

export function DealCompanyChip({ name, fullTextOnHover = false }: { name?: string | null; fullTextOnHover?: boolean }) {
  if (!name?.trim()) return null;
  return <span className="hub-pill deal-company-chip" {...(fullTextOnHover ? { title: name } : {})} data-tone="muted"><Building2 size={13} aria-hidden="true" /><span>{name}</span></span>;
}
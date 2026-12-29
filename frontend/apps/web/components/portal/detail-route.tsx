'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { LoadingBlock, PageBody } from '@/components/portal/parts';

export function DetailRoute({ children }: { children: (id: string) => ReactNode }) {
  const path = usePathname();
  const [detail, setDetail] = useState<{ path: string; id: string }>();

  useEffect(() => {
    const segment = window.location.pathname.split('/').filter(Boolean).at(-1);
    setDetail({ path, id: segment && segment !== 'detail' ? segment : '' });
  }, [path]);

  if (!detail || detail.path !== path) {
    return <PageBody><LoadingBlock rows={7} /></PageBody>;
  }
  if (!detail.id) {
    return <PageBody>No record was selected.</PageBody>;
  }
  return children(detail.id);
}

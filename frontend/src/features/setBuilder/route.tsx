import React from 'react';
import type { RouteDef } from '../../routes/registry';

const CueSheet = React.lazy(() => import('./CueSheet'));

// See PRT-006: the printable set is its own print-ready route, opened from "Print set" in the Set builder's More actions.
export const route: RouteDef[] = [{ path: '/sets/:id/print', element: <CueSheet /> }];

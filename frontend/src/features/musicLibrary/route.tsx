import React from 'react';
import type { RouteDef } from '../../routes/registry';

const LibraryPage = React.lazy(() => import('./LibraryPage'));
const SetBuilderPage = React.lazy(() => import('./SetBuilderPage'));
const BuyListPage = React.lazy(() => import('./BuyListPage'));
const ReviewQueuePage = React.lazy(() => import('./ReviewQueuePage'));
const CueSheet = React.lazy(() => import('./CueSheet'));

export const route: RouteDef[] = [
  { path: '/library', element: <LibraryPage /> },
  { path: '/sets', element: <SetBuilderPage /> },
  { path: '/sets/:id/print', element: <CueSheet /> },
  { path: '/library/buy', element: <BuyListPage /> },
  { path: '/library/review', element: <ReviewQueuePage /> },
];

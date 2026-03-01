import { lazy } from 'react';

export const TasksListPage = lazy(() => import('./TasksListPage'));
export const TaskDetailPage = lazy(() => import('./TaskDetailPage'));
export { TasksTwoPanelLayout } from './TasksTwoPanelLayout';

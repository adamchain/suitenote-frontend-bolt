import { useParams, Navigate } from 'react-router-dom';
import TaskDetailPage from './TaskDetailPage';

export function TasksTwoPanelLayout() {
  const { id } = useParams<{ id: string }>();

  // If no ID, redirect to tasks list
  if (!id) {
    return <Navigate to="/tasks" replace />;
  }

  // Show only the task detail page without left sidebar
  return <TaskDetailPage />;
}

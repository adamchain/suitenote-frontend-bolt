import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input, Select, TextArea } from '../ui/Form';
import { Button } from '../ui/Button';
import { useUpdateTask } from '../../services/tasks.api';
import { useUsers } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { TaskPriority, TaskTag } from '@standard/shared';
import type { Task } from '../../services/tasks.api';
import { cn } from '../../lib/utils';

// Task tag options
const TASK_TAGS: { value: TaskTag; label: string; color: string }[] = [
  { value: 'urgent', label: 'Urgent', color: 'red' },
  { value: 'follow_up', label: 'Follow-up', color: 'blue' },
  { value: 'review', label: 'Review', color: 'purple' },
  { value: 'waiting', label: 'Waiting', color: 'amber' },
];

const editTaskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  assignedTo: z.string().min(1, 'Please select an assignee'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  tags: z.array(z.enum(['urgent', 'follow_up', 'review', 'waiting'])).optional(),
  dueAt: z.string().min(1, 'Due date is required'),
});

type EditTaskFormData = z.infer<typeof editTaskSchema>;

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
}

export function EditTaskModal({ isOpen, onClose, task }: EditTaskModalProps) {
  const { data: usersData } = useUsers();
  const updateTaskMutation = useUpdateTask();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<EditTaskFormData>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      assignedTo: '',
      priority: 'normal',
      tags: [],
      dueAt: '',
    },
  });

  useEffect(() => {
    if (isOpen && task) {
      reset({
        title: task.title,
        description: task.description ?? '',
        assignedTo: (typeof task.assignedTo === 'object' && task.assignedTo !== null
          ? (task.assignedTo as any)._id
          : task.assignedTo) ?? '',
        priority: (task.priority as TaskPriority) ?? 'normal',
        tags: (task.tags as TaskTag[]) ?? [],
        dueAt: task.dueAt ? (() => {
          // Parse the date and format in local timezone to avoid off-by-one errors
          const d = new Date(task.dueAt);
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        })() : '',
      });
    }
  }, [isOpen, task, reset]);

  const onSubmit = async (data: EditTaskFormData) => {
    if (!task) return;
    try {
      await updateTaskMutation.mutateAsync({
        _id: task._id,
        title: data.title,
        description: data.description,
        assignedTo: data.assignedTo,
        priority: (data.priority as TaskPriority) || 'normal',
        tags: (data.tags as TaskTag[]) || [],
        dueAt: new Date(data.dueAt + 'T12:00:00').toISOString(),
      });
      toast.success('Task updated');
      onClose();
    } catch {
      toast.error('Failed to update task');
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const userOptions =
    usersData?.users?.map((user) => ({
      value: user._id,
      label: `${user.firstName} ${user.lastName}`,
    })) ?? [];

  if (!task) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Edit Task" size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Title"
          placeholder="Enter task title"
          error={errors.title?.message}
          required
          {...register('title')}
        />

        <TextArea
          label="Description"
          placeholder="Enter task description (optional)"
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Assign To"
            placeholder="Select assignee"
            options={userOptions}
            error={errors.assignedTo?.message}
            required
            {...register('assignedTo')}
          />

          <Select
            label="Priority"
            placeholder="Select priority"
            options={priorityOptions}
            error={errors.priority?.message}
            {...register('priority')}
          />
        </div>

        <Input
          type="date"
          label="Due Date"
          error={errors.dueAt?.message}
          required
          {...register('dueAt')}
        />

        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Tags</label>
          <Controller
            name="tags"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {TASK_TAGS.map((tag) => {
                  const isSelected = field.value?.includes(tag.value);
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      onClick={() => {
                        const current = field.value || [];
                        if (isSelected) {
                          field.onChange(current.filter((t) => t !== tag.value));
                        } else {
                          field.onChange([...current, tag.value]);
                        }
                      }}
                      className={cn(
                        'px-3 py-1.5 rounded-md text-sm font-medium border transition-colors',
                        isSelected
                          ? tag.color === 'red'
                            ? 'bg-red-500/20 text-red-400 border-red-500/30'
                            : tag.color === 'blue'
                            ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                            : tag.color === 'purple'
                            ? 'bg-purple-500/20 text-purple-400 border-purple-500/30'
                            : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          : 'bg-muted/50 text-muted-foreground border-border hover:bg-muted'
                      )}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </div>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={updateTaskMutation.isPending}>
            Save Changes
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

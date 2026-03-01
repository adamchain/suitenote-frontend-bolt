import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input, Select, TextArea } from '../ui/Form';
import { Button } from '../ui/Button';
import { useCreateTask } from '../../services/tasks.api';
import { useUsers } from '../../services/settings.api';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/notificationStore';
import type { TaskPriority, TaskTag } from '@standard/shared';
import { cn } from '../../lib/utils';

// Task tag options
const TASK_TAGS: { value: TaskTag; label: string; color: string }[] = [
  { value: 'urgent', label: 'Urgent', color: 'red' },
  { value: 'follow_up', label: 'Follow-up', color: 'blue' },
  { value: 'review', label: 'Review', color: 'purple' },
  { value: 'waiting', label: 'Waiting', color: 'amber' },
];

const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  assignedTo: z.string().min(1, 'Please select an assignee'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  tags: z.array(z.enum(['urgent', 'follow_up', 'review', 'waiting'])).optional(),
  dueAt: z.string().min(1, 'Due date is required'),
});

type CreateTaskFormData = z.infer<typeof createTaskSchema>;

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactId?: string;
  workflowInstanceId?: string;
  workflowStepId?: string;
}

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export function CreateTaskModal({
  isOpen,
  onClose,
  contactId,
  workflowInstanceId,
  workflowStepId,
}: CreateTaskModalProps) {
  const { data: usersData } = useUsers();
  const createTaskMutation = useCreateTask();
  const currentUser = useAuthStore((state) => state.user);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<CreateTaskFormData>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      priority: 'normal',
      tags: [],
      dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 1 week from now
      assignedTo: '',
    },
  });

  // Set default assignee to current user when modal opens
  useEffect(() => {
    if (isOpen && currentUser?._id) {
      setValue('assignedTo', currentUser._id);
    }
  }, [isOpen, currentUser, setValue]);

  const onSubmit = async (data: CreateTaskFormData) => {
    try {
      await createTaskMutation.mutateAsync({
        title: data.title,
        description: data.description,
        assignedTo: data.assignedTo,
        priority: (data.priority as TaskPriority) || 'normal',
        tags: (data.tags as TaskTag[]) || [],
        dueAt: new Date(data.dueAt + 'T12:00:00').toISOString(),
        contactId,
        workflowInstanceId,
        workflowStepId,
      });
      toast.success('Task created successfully');
      reset();
      onClose();
    } catch (error) {
      toast.error('Failed to create task');
    }
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const userOptions = usersData?.users?.map((user) => ({
    value: user._id,
    label: `${user.firstName} ${user.lastName}`,
  })) || [];

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Task" size="lg">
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
          <Button type="submit" isLoading={createTaskMutation.isPending}>
            Create Task
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

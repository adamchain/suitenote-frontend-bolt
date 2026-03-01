import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateTask } from '../../services/tasks.api';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/notificationStore';
import { Input } from '../ui/Form';
import { Button } from '../ui/Button';

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
});

type FormData = z.infer<typeof schema>;

interface CreateTaskDropdownFormProps {
  onClose: () => void;
}

export function CreateTaskDropdownForm({ onClose }: CreateTaskDropdownFormProps) {
  const focusRef = useRef<HTMLInputElement | null>(null);
  const user = useAuthStore((s) => s.user);
  const createTaskMutation = useCreateTask();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { title: '' },
  });

  const { ref: registerRef, ...titleRegister } = register('title');

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      focusRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const onSubmit = async (data: FormData) => {
    if (!user?._id) {
      toast.error('Unable to create task');
      return;
    }
    try {
      await createTaskMutation.mutateAsync({
        title: data.title.trim(),
        assignedTo: user._id,
        priority: 'normal',
        dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
      toast.success('Task created');
      reset();
      onClose();
    } catch {
      toast.error('Failed to create task');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-2 w-72 space-y-2">
      <Input
        ref={(el) => {
          registerRef(el);
          focusRef.current = el;
        }}
        placeholder="Task title"
        error={errors.title?.message}
        className="text-sm"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        {...titleRegister}
      />
      <div className="flex justify-end gap-1.5 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button type="submit" size="sm" isLoading={createTaskMutation.isPending}>
          Add task
        </Button>
      </div>
    </form>
  );
}

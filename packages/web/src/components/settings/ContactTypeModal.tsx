import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input } from '../ui/Form';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useCreateContactLifecycleConfig } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import type { ContactLifecycleConfig } from '@standard/shared';
import { ArrowRight, DotsSixVertical, Plus, Trash } from '@phosphor-icons/react';

interface ContactTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingConfig?: ContactLifecycleConfig | null;
}

interface StateFormData {
  id: string;
  name: string;
  label: string;
  isInitial: boolean;
  isFinal: boolean;
  allowedTransitions: string[];
}

const generateId = () => `state_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

const defaultStates: StateFormData[] = [
  { id: generateId(), name: 'new', label: 'New', isInitial: true, isFinal: false, allowedTransitions: ['active'] },
  { id: generateId(), name: 'active', label: 'Active', isInitial: false, isFinal: false, allowedTransitions: ['inactive'] },
  { id: generateId(), name: 'inactive', label: 'Inactive', isInitial: false, isFinal: true, allowedTransitions: [] },
];

export function ContactTypeModal({ isOpen, onClose, existingConfig }: ContactTypeModalProps) {
  const [contactType, setContactType] = useState('');
  const [states, setStates] = useState<StateFormData[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createMutation = useCreateContactLifecycleConfig();
  const isEditing = !!existingConfig;

  useEffect(() => {
    if (existingConfig) {
      setContactType(existingConfig.contactType);
      setStates(
        existingConfig.states.map((s) => ({
          id: generateId(),
          name: s.name,
          label: s.label,
          isInitial: s.isInitial,
          isFinal: s.isFinal,
          allowedTransitions: s.allowedTransitions,
        }))
      );
    } else {
      setContactType('');
      setStates(defaultStates.map((s) => ({ ...s, id: generateId() })));
    }
    setErrors({});
  }, [existingConfig, isOpen]);

  const addState = () => {
    const newState: StateFormData = {
      id: generateId(),
      name: '',
      label: '',
      isInitial: false,
      isFinal: false,
      allowedTransitions: [],
    };
    setStates([...states, newState]);
  };

  const removeState = (stateId: string) => {
    const stateToRemove = states.find((s) => s.id === stateId);
    if (!stateToRemove) return;

    // Remove state and clean up transitions pointing to it
    setStates(
      states
        .filter((s) => s.id !== stateId)
        .map((s) => ({
          ...s,
          allowedTransitions: s.allowedTransitions.filter((t) => t !== stateToRemove.name),
        }))
    );
  };

  const updateState = (stateId: string, updates: Partial<StateFormData>) => {
    setStates(
      states.map((s) => {
        if (s.id !== stateId) return s;
        const updated = { ...s, ...updates };

        // Auto-generate name from label if name is empty
        if (updates.label && !s.name) {
          updated.name = updates.label.toLowerCase().replace(/\s+/g, '_');
        }

        // If setting as initial, clear initial from others
        if (updates.isInitial) {
          return updated;
        }
        return updated;
      })
    );

    // If setting a state as initial, unset others
    if (updates.isInitial) {
      setStates((prev) =>
        prev.map((s) =>
          s.id === stateId ? s : { ...s, isInitial: false }
        )
      );
    }
  };

  const toggleTransition = (fromStateId: string, toStateName: string) => {
    setStates(
      states.map((s) => {
        if (s.id !== fromStateId) return s;
        const hasTransition = s.allowedTransitions.includes(toStateName);
        return {
          ...s,
          allowedTransitions: hasTransition
            ? s.allowedTransitions.filter((t) => t !== toStateName)
            : [...s.allowedTransitions, toStateName],
        };
      })
    );
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!contactType.trim()) {
      newErrors.contactType = 'Contact type name is required';
    }

    if (states.length === 0) {
      newErrors.states = 'At least one state is required';
    }

    const hasInitial = states.some((s) => s.isInitial);
    if (!hasInitial) {
      newErrors.states = 'One state must be marked as initial';
    }

    states.forEach((state, idx) => {
      if (!state.label.trim()) {
        newErrors[`state_${idx}_label`] = 'Label is required';
      }
      if (!state.name.trim()) {
        newErrors[`state_${idx}_name`] = 'Name is required';
      }
    });

    // Check for duplicate names
    const names = states.map((s) => s.name.toLowerCase());
    const duplicates = names.filter((name, idx) => names.indexOf(name) !== idx);
    if (duplicates.length > 0) {
      newErrors.states = 'State names must be unique';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    try {
      await createMutation.mutateAsync({
        contactType: contactType.trim(),
        states: states.map((s, idx) => ({
          name: s.name.toLowerCase().replace(/\s+/g, '_'),
          label: s.label,
          order: idx,
          isInitial: s.isInitial,
          isFinal: s.isFinal,
          allowedTransitions: s.allowedTransitions,
        })),
      });
      toast.success(isEditing ? 'Contact type updated' : 'Contact type created');
      onClose();
    } catch (error) {
      toast.error(isEditing ? 'Failed to update contact type' : 'Failed to create contact type');
    }
  };

  const handleClose = () => {
    setContactType('');
    setStates([]);
    setErrors({});
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? 'Edit Contact Type' : 'Create Contact Type'}
      size="lg"
    >
      <form onSubmit={handleSubmit}>
        <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
          {/* Contact TextT Name */}
          <Input
            label="Contact TextT Name"
            value={contactType}
            onChange={(e) => setContactType(e.target.value)}
            placeholder="e.g., Customer, Vendor, Lead"
            error={errors.contactType}
            required
            disabled={isEditing}
          />
          {isEditing && (
            <p className="text-xs text-gray-500 -mt-4">
              Contact type name cannot be changed after creation
            </p>
          )}

          {/* Lifecycle States */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-sm font-semibold text-gray-700">
                Lifecycle States
              </label>
              <Button type="button" variant="outline" size="sm" onClick={addState}>
                <Plus className="h-4 w-4 mr-1" />
                Add State
              </Button>
            </div>

            {errors.states && (
              <p className="text-sm text-red-600 mb-2">{errors.states}</p>
            )}

            <div className="space-y-3">
              {states.map((state, idx) => (
                <div
                  key={state.id}
                  className="border border-gray-300 rounded-lg p-4 bg-gray-50"
                >
                  <div className="flex items-start gap-3">
                    <DotsSixVertical className="h-5 w-5 text-gray-400 mt-2 flex-shrink-0" />

                    <div className="flex-1 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label="Display Label"
                          value={state.label}
                          onChange={(e) => updateState(state.id, { label: e.target.value })}
                          placeholder="e.g., Active"
                          error={errors[`state_${idx}_label`]}
                          required
                        />
                        <Input
                          label="Internal Name"
                          value={state.name}
                          onChange={(e) =>
                            updateState(state.id, {
                              name: e.target.value.toLowerCase().replace(/\s+/g, '_'),
                            })
                          }
                          placeholder="e.g., active"
                          error={errors[`state_${idx}_name`]}
                          required
                        />
                      </div>

                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={state.isInitial}
                            onChange={(e) => updateState(state.id, { isInitial: e.target.checked })}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                          <span className="text-sm text-gray-700">Initial State</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={state.isFinal}
                            onChange={(e) => updateState(state.id, { isFinal: e.target.checked })}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                          <span className="text-sm text-gray-700">Final State</span>
                        </label>
                      </div>

                      {/* Allowed Transitions */}
                      {states.length > 1 && (
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 mb-2">
                            Can transition to:
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {states
                              .filter((s) => s.id !== state.id && s.name)
                              .map((targetState) => (
                                <button
                                  key={targetState.id}
                                  type="button"
                                  onClick={() => toggleTransition(state.id, targetState.name)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold transition-colors ${
                                    state.allowedTransitions.includes(targetState.name)
                                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                                      : 'bg-gray-100 text-gray-600 border border-gray-300 hover:bg-gray-200'
                                  }`}
                                >
                                  <ArrowRight className="h-3 w-3" />
                                  {targetState.label || targetState.name}
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeState(state.id)}
                      className="p-1 text-gray-400 hover:text-red-600"
                      disabled={states.length <= 1}
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          {states.length > 0 && states.some((s) => s.label) && (
            <div className="border-t pt-4">
              <label className="block text-sm font-semibold text-gray-700 mb-3">
                Lifecycle Preview
              </label>
              <div className="flex flex-wrap items-center gap-2 p-4 bg-gray-100 rounded-lg">
                {states
                  .filter((s) => s.label)
                  .map((state, idx, arr) => (
                    <div key={state.id} className="flex items-center gap-2">
                      <Badge
                        variant={
                          state.isInitial
                            ? 'primary'
                            : state.isFinal
                            ? 'secondary'
                            : 'default'
                        }
                      >
                        {state.label}
                      </Badge>
                      {idx < arr.length - 1 && state.allowedTransitions.length > 0 && (
                        <ArrowRight className="h-4 w-4 text-gray-400" />
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createMutation.isPending}>
            {isEditing ? 'Save Changes' : 'Create Contact Type'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

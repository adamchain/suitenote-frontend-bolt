import { useState } from 'react';
import { useContactLifecycleConfigs } from '../../services/contacts.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ContactTypeModal } from '../../components/settings/ContactTypeModal';
import type { ContactLifecycleConfig } from '@standard/shared';
import { ArrowRight, Pencil, Plus, Users } from '@phosphor-icons/react';

export default function ContactTypesSettingsPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ContactLifecycleConfig | null>(null);
  const [configToDelete, setConfigToDelete] = useState<ContactLifecycleConfig | null>(null);

  const { data: lifecycleConfigs, isLoading } = useContactLifecycleConfigs();

  const configs = lifecycleConfigs || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Contact Types</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Define contact types and their lifecycle states for your organization
          </p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Contact TextT
        </Button>
      </div>

      {configs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">No contact types configured</h3>
            <p className="text-sm text-zinc-500 mb-4 max-w-md mx-auto">
              Contact types help you categorize your contacts (e.g., Customers, Vendors, Leads) and define their lifecycle stages.
            </p>
            <Button onClick={() => setIsModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Contact TextT
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {configs.map((config) => (
            <Card key={config._id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{config.contactType}</CardTitle>
                    <p className="text-sm text-zinc-500">
                      {config.states.length} lifecycle state{config.states.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingConfig(config)}
                  >
                    <Pencil className="h-4 w-4 mr-1" />
                    PencilSimple
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {/* Lifecycle States Flow */}
                <div className="mt-2">
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
                    Lifecycle Flow
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {config.states
                      .sort((a, b) => a.order - b.order)
                      .map((state, idx, arr) => (
                        <div key={state.name} className="flex items-center gap-2">
                          <Badge
                            variant={
                              state.isInitial
                                ? 'primary'
                                : state.isFinal
                                ? 'secondary'
                                : 'default'
                            }
                            className="text-sm"
                          >
                            {state.label}
                            {state.isInitial && (
                              <span className="ml-1 text-xs opacity-75">(Start)</span>
                            )}
                            {state.isFinal && (
                              <span className="ml-1 text-xs opacity-75">(End)</span>
                            )}
                          </Badge>
                          {idx < arr.length - 1 && (
                            <ArrowRight className="h-4 w-4 text-gray-400" />
                          )}
                        </div>
                      ))}
                  </div>
                </div>

                {/* Transitions Summary */}
                <div className="mt-4 pt-4 border-t">
                  <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                    Allowed Transitions
                  </p>
                  <div className="text-sm text-zinc-400 space-y-1">
                    {config.states
                      .filter((s) => s.allowedTransitions.length > 0)
                      .map((state) => (
                        <div key={state.name} className="flex items-center gap-2">
                          <span className="font-semibold">{state.label}</span>
                          <ArrowRight className="h-3 w-3 text-gray-400" />
                          <span>
                            {state.allowedTransitions
                              .map((t) => config.states.find((s) => s.name === t)?.label || t)
                              .join(', ')}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <ContactTypeModal
        isOpen={isModalOpen || !!editingConfig}
        onClose={() => {
          setIsModalOpen(false);
          setEditingConfig(null);
        }}
        existingConfig={editingConfig}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!configToDelete}
        onClose={() => setConfigToDelete(null)}
        onConfirm={() => {
          // Note: Delete functionality would need to be added to the API
          setConfigToDelete(null);
        }}
        title="Delete Contact Type"
        message={`Are you sure you want to delete "${configToDelete?.contactType}"? This may affect existing contacts.`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}

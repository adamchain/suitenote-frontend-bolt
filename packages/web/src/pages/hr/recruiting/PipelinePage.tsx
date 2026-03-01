import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCandidates, useRequisitions, useUpdateCandidate } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { ModulePage } from '../../../components/modules/_shared';
import { FilterBar } from '../../../components/ui/FilterBar';
import { PageHeaderAction } from '../../../components/page-sections';
import { toast } from '../../../stores/notificationStore';
import { formatDate } from '../../../lib/utils';
import {
  Plus,
  Users,
  Envelope,
  DotsSixVertical,
} from '@phosphor-icons/react';

const STAGES = [
  { value: 'new', label: 'New', color: 'border-blue-500' },
  { value: 'screening', label: 'Screening', color: 'border-purple-500' },
  { value: 'phone_screen', label: 'Phone Screen', color: 'border-indigo-500' },
  { value: 'interview', label: 'Interview', color: 'border-cyan-500' },
  { value: 'offer', label: 'Offer', color: 'border-green-500' },
  { value: 'hired', label: 'Hired', color: 'border-emerald-500' },
];

interface CandidateCardProps {
  candidate: any;
  onStageChange: (candidateId: string, newStage: string) => void;
  onClick: () => void;
}

function CandidateCard({ candidate, onClick }: CandidateCardProps) {
  return (
    <div
      className="bg-card border border-border rounded-lg p-3 cursor-pointer hover:shadow-md transition-shadow group"
      onClick={onClick}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('candidateId', candidate._id);
        e.dataTransfer.setData('currentStage', candidate.stage);
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <DotsSixVertical className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 cursor-grab" />
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-xs">
          {candidate.firstName?.[0]}{candidate.lastName?.[0]}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm truncate">
            {candidate.firstName} {candidate.lastName}
          </h4>
        </div>
      </div>

      <div className="text-xs text-muted-foreground mb-2 truncate">
        {candidate.requisitionId?.title || 'No position'}
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        {candidate.email && (
          <div className="flex items-center gap-1 truncate">
            <Envelope className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{candidate.email}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
        <span className="text-xs text-muted-foreground">
          {formatDate(candidate.appliedAt || candidate.createdAt)}
        </span>
        {candidate.rating && (
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <span
                key={star}
                className={`text-xs ${star <= candidate.rating ? 'text-yellow-400' : 'text-muted-foreground'}`}
              >
                ★
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PipelinePage() {
  const navigate = useNavigate();
  const [requisitionFilter, setRequisitionFilter] = useState('');

  const { data: requisitionsData } = useRequisitions({ status: 'open', limit: 100 });
  const { data: candidatesData, isLoading } = useCandidates({
    requisitionId: requisitionFilter || undefined,
    limit: 500,
  });

  const updateCandidateMutation = useUpdateCandidate();

  const candidates = candidatesData?.candidates || [];
  const requisitions = requisitionsData?.requisitions || [];

  // Group candidates by stage
  const candidatesByStage = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    STAGES.forEach((stage) => {
      grouped[stage.value] = [];
    });

    candidates.forEach((candidate: any) => {
      const stage = candidate.stage || 'applied';
      if (grouped[stage]) {
        grouped[stage].push(candidate);
      }
    });

    return grouped;
  }, [candidates]);

  const handleStageChange = async (candidateId: string, newStage: string) => {
    try {
      await updateCandidateMutation.mutateAsync({
        id: candidateId,
        stage: newStage as any,
      });
      toast.success('Candidate moved to ' + newStage.replace('_', ' '));
    } catch {
      toast.error('Failed to update candidate');
    }
  };

  const handleDrop = (e: React.DragEvent, newStage: string) => {
    e.preventDefault();
    const candidateId = e.dataTransfer.getData('candidateId');
    const currentStage = e.dataTransfer.getData('currentStage');

    if (currentStage !== newStage) {
      handleStageChange(candidateId, newStage);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const requisitionOptions = [
    { value: '', label: 'All Positions' },
    ...requisitions.map((r: any) => ({
      value: r._id,
      label: r.title,
    })),
  ];

  return (
    <ModulePage
      title="Recruiting Pipeline"
      toolbar={
        <FilterBar>
          <FilterBar.Select
            value={requisitionFilter}
            onChange={setRequisitionFilter}
            options={requisitionOptions}
            placeholder="Requisition"
          />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => { /* TODO: Add candidate modal */ }} icon={Plus}>Add Candidate</PageHeaderAction>}
    >
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <div className="flex gap-4 h-full min-w-max">
            {STAGES.map((stage) => (
              <div
                key={stage.value}
                className={`w-72 flex flex-col bg-muted/30 rounded-lg border-t-4 ${stage.color}`}
                onDrop={(e) => handleDrop(e, stage.value)}
                onDragOver={handleDragOver}
              >
                {/* Stage Header */}
                <div className="p-3 border-b border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">{stage.label}</h3>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                      {candidatesByStage[stage.value]?.length || 0}
                    </span>
                  </div>
                </div>

                {/* Candidates */}
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {candidatesByStage[stage.value]?.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No candidates</p>
                    </div>
                  ) : (
                    candidatesByStage[stage.value]?.map((candidate: any) => (
                      <CandidateCard
                        key={candidate._id}
                        candidate={candidate}
                        onStageChange={handleStageChange}
                        onClick={() => navigate(`/hr/recruiting/candidates/${candidate._id}`)}
                      />
                    ))
                  )}
                </div>
              </div>
            ))}

            {/* Rejected/Withdrawn column */}
            <div className="w-72 flex flex-col bg-muted/30 rounded-lg border-t-4 border-red-500 opacity-60">
              <div className="p-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Rejected / Withdrawn</h3>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {candidates.filter((c: any) => c.stage === 'rejected' || c.stage === 'withdrawn').length}
                  </span>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {candidates
                  .filter((c: any) => c.stage === 'rejected' || c.stage === 'withdrawn')
                  .map((candidate: any) => (
                    <CandidateCard
                      key={candidate._id}
                      candidate={candidate}
                      onStageChange={handleStageChange}
                      onClick={() => navigate(`/hr/recruiting/candidates/${candidate._id}`)}
                    />
                  ))}
              </div>
            </div>
          </div>
        )}
    </ModulePage>
  );
}

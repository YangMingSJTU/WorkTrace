import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import type { WorkflowStep } from '@worktrace/shared';
import StepCard from './StepCard';

interface StepListProps {
  steps: WorkflowStep[];
  projectId: string;
  onReorder: (stepIds: string[]) => void;
  onEdit: (step: WorkflowStep) => void;
  onRegenerate: (stepId: string) => Promise<void>;
  onDelete: (stepId: string) => Promise<void>;
}

export default function StepList({
  steps,
  projectId,
  onReorder,
  onEdit,
  onRegenerate,
  onDelete,
}: StepListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = steps.findIndex((s) => s.id === active.id);
    const newIndex = steps.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(steps, oldIndex, newIndex);
    onReorder(reordered.map((s) => s.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={steps.map((s) => s.id)}
        strategy={verticalListSortingStrategy}
      >
        {steps.map((step) => (
          <StepCard
            key={step.id}
            step={step}
            projectId={projectId}
            onEdit={onEdit}
            onRegenerate={onRegenerate}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>
    </DndContext>
  );
}

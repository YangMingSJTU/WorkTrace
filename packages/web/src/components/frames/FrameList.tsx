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
import type { Frame } from '@worktrace/shared';
import FrameCard from './FrameCard';

interface FrameListProps {
  frames: Frame[];
  projectId: string;
  onReorder: (frameIds: string[]) => void;
  onDescriptionChange: (frameId: string, description: string) => void;
  onDelete: (frameId: string) => void;
}

export default function FrameList({
  frames,
  projectId,
  onReorder,
  onDescriptionChange,
  onDelete,
}: FrameListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = frames.findIndex((f) => f.id === active.id);
    const newIndex = frames.findIndex((f) => f.id === over.id);
    const reordered = arrayMove(frames, oldIndex, newIndex);
    onReorder(reordered.map((f) => f.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={frames.map((f) => f.id)}
        strategy={verticalListSortingStrategy}
      >
        {frames.map((frame) => (
          <FrameCard
            key={frame.id}
            frame={frame}
            projectId={projectId}
            onDescriptionChange={onDescriptionChange}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>
    </DndContext>
  );
}

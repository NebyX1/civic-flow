import { useEffect, useRef, useSyncExternalStore, type ReactNode, type Ref } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDndContext, useSensor, useSensors,
  type Announcements, type DndContextProps, type DragEndEvent, type DragStartEvent, type DropAnimation,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { detectKanbanCollision, kanbanKeyboardCoordinates } from './kanbanCollision';

const motionPreference = '(prefers-reduced-motion: reduce)';

function subscribeToMotionPreference(listener: () => void) {
  const media = window.matchMedia(motionPreference);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const prefersReducedMotion = () => window.matchMedia(motionPreference).matches;

const announcements: Announcements = {
  onDragStart: ({ active }) => `Has tomado ${active.data.current?.title}.`,
  onDragOver: ({ active, over }) => {
    if (over && over.id !== active.data.current?.lane) return `Puedes soltar en ${over.data.current?.laneLabel}.`;
  },
  onDragEnd: ({ active, over }) => over && over.id !== active.data.current?.lane
    ? `${active.data.current?.title} se soltó en ${over.data.current?.laneLabel}.`
    : `${active.data.current?.title} sigue en ${active.data.current?.laneLabel}.`,
  onDragCancel: ({ active }) => `Movimiento de ${active.data.current?.title} cancelado.`,
};

type Props = Pick<DndContextProps, 'onDragStart' | 'onDragEnd' | 'onDragCancel'> & {
  children: ReactNode;
  preview: ReactNode;
};

function KanbanGrid({ children, gridRef }: { children: ReactNode; gridRef: Ref<HTMLDivElement> }) {
  const { active } = useDndContext();
  return <div ref={gridRef} className="kanban" data-dragging={!!active || undefined}>{children}</div>;
}

export default function KanbanDnd({ children, preview, onDragStart, onDragEnd, onDragCancel }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  const dropLane = useRef<string | null>(null);
  const focusTask = useRef<{ id: number; lane: string } | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: kanbanKeyboardCoordinates,
      scrollBehavior: reducedMotion ? 'instant' : 'smooth',
    }),
  );

  useEffect(() => {
    const pending = focusTask.current;
    if (!pending) return;

    const grip = grid.current?.querySelector<HTMLButtonElement>(
      `[data-status="${pending.lane}"] [data-task-id="${pending.id}"] .drag-handle`,
    );
    if (grip) {
      if (document.activeElement === document.body) grip.focus();
      focusTask.current = null;
    }
  });

  const start = (event: DragStartEvent) => {
    dropLane.current = null;
    focusTask.current = null;
    onDragStart?.(event);
  };

  const end = (event: DragEndEvent) => {
    const { active, activatorEvent, over } = event;
    if (over && typeof over.id === 'string' && over.id !== active.data.current?.lane) {
      dropLane.current = over.id;
      if (activatorEvent.type === 'keydown' && typeof active.id === 'number') {
        focusTask.current = { id: active.id, lane: over.id };
      }
    }
    onDragEnd?.(event);
  };

  const dropAnimation: DropAnimation = ({ active, dragOverlay, transform }) => {
    // The server may still be saving the move when we release the preview.
    const awaitingMove = dropLane.current && active.data.current?.lane !== dropLane.current;
    const from = { transform: CSS.Transform.toString(transform), opacity: 1 };
    const to = awaitingMove ? { ...from, opacity: 0 } : {
      opacity: 1,
      transform: CSS.Transform.toString({
        ...transform,
        x: transform.x + active.rect.left - dragOverlay.rect.left,
        y: transform.y + active.rect.top - dragOverlay.rect.top,
      }),
    };
    dragOverlay.node.classList.add('kanban-overlay-settling');
    if (!awaitingMove) active.node.classList.add('kanban-task-settling');

    const animation = dragOverlay.node.animate([from, to], {
      duration: 220,
      easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
      fill: 'forwards',
    });
    const reveal = () => active.node.classList.remove('kanban-task-settling');
    return animation.finished.then(reveal, reveal);
  };

  return (
    <DndContext
      onDragStart={start}
      onDragEnd={end}
      onDragCancel={onDragCancel}
      sensors={sensors}
      collisionDetection={detectKanbanCollision}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'Presiona Espacio para tomar la tarea. Usa las flechas izquierda y derecha para cambiar de columna, Espacio para soltarla o Escape para cancelar.',
        },
      }}
    >
      <KanbanGrid gridRef={grid}>{children}</KanbanGrid>
      <DragOverlay
        className="kanban-overlay"
        dropAnimation={reducedMotion ? null : dropAnimation}
        style={{ pointerEvents: 'none' }}
        transition={reducedMotion ? 'none' : undefined}
      >
        {preview && <div className="kanban-preview" aria-hidden="true" inert>{preview}</div>}
      </DragOverlay>
    </DndContext>
  );
}

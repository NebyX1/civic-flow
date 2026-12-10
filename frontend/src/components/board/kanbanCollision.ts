import { closestCenter, pointerWithin, type CollisionDetection, type KeyboardCoordinateGetter } from '@dnd-kit/core';

export const detectKanbanCollision: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

export const kanbanKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
  event.preventDefault();

  const { active, collisionRect, droppableRects, over } = context;
  const current = droppableRects.get(over?.id ?? active?.data.current?.lane);
  if (!current || !collisionRect) return;

  const lanes = [...droppableRects.values()].sort((left, right) => left.left - right.left);
  const direction = event.code === 'ArrowLeft' ? -1 : 1;
  const next = lanes[lanes.indexOf(current) + direction];
  if (next) {
    return {
      x: next.left + (next.width - collisionRect.width) / 2,
      y: collisionRect.top,
    };
  }
};

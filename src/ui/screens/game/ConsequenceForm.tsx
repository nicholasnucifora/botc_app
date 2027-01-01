import { ConsequenceFields } from './ConsequenceFields';
import type { Consequence } from '../../../engine/model/events';
import { who } from '../../../engine/day/note';
import { NoteParts } from '../../components/NoteParts';
import { useGame } from '../../useGame';

export function Person({ id }: { id: string }) {
  const { state } = useGame();
  return <NoteParts state={state} roleIcons={false} parts={[who(id)]} />;
}

export function ReminderTime({ reminder }: { reminder: Consequence & { due: number } }) {
  return (
    <span className="muted">
      {reminder.when === 'night'
        ? 'Night ' + reminder.due
        : reminder.when === 'day'
          ? 'Day ' + reminder.due
          : reminder.when === 'nominations'
            ? 'Nominations · Day ' + reminder.due
            : 'Until dismissed'}
    </span>
  );
}

export function ConsequenceForm(props: Omit<Parameters<typeof ConsequenceFields>[0], 'state'>) {
  const { state } = useGame();
  return <ConsequenceFields state={state} {...props} />;
}

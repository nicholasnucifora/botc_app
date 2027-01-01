import { Icon } from './LineIcon';

export function LocationAccess({
  open,
  setOpen,
  creating = false,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  creating?: boolean;
}) {
  return (
    <div className="location-access">
      <span>Require a Storyteller password?</span>
      <div className="segmented" role="group" aria-label="Require a Storyteller password?">
        <button type="button" aria-pressed={!open} onClick={() => setOpen(false)}>
          <Icon name="lock" size={16} />
          Yes
        </button>
        <button type="button" aria-pressed={open} onClick={() => setOpen(true)}>
          No, open to all
        </button>
      </div>
      <p className={open ? 'notice warning' : 'field-note'}>
        {open ? (
          <>
            Anyone with the site link can join as Storyteller, see private roles and bags, and
            change or delete games.{' '}
            {creating
              ? 'Only this browser can set a password later.'
              : 'Your password still controls location access settings.'}
          </>
        ) : (
          'Players can still RSVP and see stats without signing in.'
        )}
      </p>
    </div>
  );
}

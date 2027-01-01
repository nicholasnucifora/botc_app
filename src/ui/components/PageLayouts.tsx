import { Icon } from './LineIcon';
import { DesignSwitch } from './DesignSwitch';

export function PageHeading({ title, back }: { title: string; back?: () => void }) {
  return (
    <header className="folio-heading">
      {back ? (
        <button className="folio-back" aria-label="Back" onClick={back}>
          <Icon name="back" size={22} />
        </button>
      ) : (
        <img src={import.meta.env.BASE_URL + 'ruby.svg'} width="44" height="44" alt="" />
      )}
      <h1>{title}</h1>
      <DesignSwitch />
    </header>
  );
}

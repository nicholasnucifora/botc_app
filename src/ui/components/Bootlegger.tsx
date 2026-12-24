import { useRef, useState } from 'react';
import { useSettings } from '../../app/settings';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { Bootlegger } from '../../engine/model/events';
import {
  EMPTY_BOOTLEGGER,
  playerSupplement,
  supplementChoices,
} from '../../engine/setup/bootlegger';
import { publicJinxes } from '../../engine/setup/jinxes';
import { CharacterGrid } from './CharacterGrid';
import { CharacterToken } from './CharacterToken';
import { JinxList } from './JinxList';
import './bootlegger.css';

function toggle(items: string[], id: string) {
  return items.includes(id) ? items.filter((item) => item !== id) : [...items, id];
}

/** Only public material. Deliberately doesn't take a bag, player or GameState. */
export function SheetAdditions({ script, extra }: { script: Script; extra: Bootlegger }) {
  const pairs = publicJinxes(script);
  const [copyMessage, setCopyMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(playerSupplement(script, extra));
      setCopyMessage('Copied the public details.');
    } catch {
      setCopyMessage('Select the text above to copy it.');
    }
  }
  return (
    <details className="card bl-reference" onToggle={() => setCopyMessage('')}>
      <summary>Extra characters &amp; rules · {script.name}</summary>
      {extra.characterIds.length > 0 && (
        <>
          <p>Anyone can claim these characters. They might or might not be in play.</p>
          {extra.characterIds.map((id) => {
            const role = getCharacter(id);
            return (
              <div className="bl-role" key={id}>
                <CharacterToken character={role} size={40} tight />
                <div>
                  <strong>{role.name}</strong> · {role.team}
                  <br />
                  {role.ability}
                </div>
              </div>
            );
          })}
        </>
      )}
      {extra.rules.length > 0 && (
        <>
          <h3 className="section-title">House rules</h3>
          {extra.rules.map((rule) => (
            <p className="bl-rule" key={rule}>
              {rule}
            </p>
          ))}
        </>
      )}
      {pairs.length > 0 && (
        <>
          <h3 className="section-title">Djinn</h3>
          <JinxList pairs={pairs} />
        </>
      )}
      {typeof navigator.clipboard?.writeText === 'function' && (
        <div className="bl-copy">
          <button onClick={() => void copy()}>Copy for players</button>
          <small role="status">{copyMessage}</small>
        </div>
      )}
    </details>
  );
}

export function BootleggerPanel({
  script,
  extra,
  required,
  open,
  setOpen,
  change,
}: {
  script: Script;
  extra: Bootlegger | null;
  required: string[];
  open: boolean;
  setOpen: (open: boolean) => void;
  change: (next: Bootlegger) => void;
}) {
  const value = extra ?? EMPTY_BOOTLEGGER;
  const { characterIds, rules } = value;
  const summary = [
    characterIds.length === 1 ? '1 extra character' : characterIds.length + ' extra characters',
    rules.length === 1 ? '1 house rule' : rules.length + ' house rules',
  ];
  const any = characterIds.length + rules.length > 0;
  return (
    <>
      <section className="card angel-stack">
        <div className="row">
          <CharacterToken character={getCharacter('bootlegger')} size={36} tight />
          <div className="grow">
            <strong>Bootlegger</strong>
            {any && <div className="muted">{summary.join(' · ')}</div>}
          </div>
          <button onClick={() => setOpen(true)} aria-label="Edit Bootlegger">
            {any ? 'Edit' : 'Set up'}
          </button>
        </div>
        {any ? (
          <SheetAdditions script={script} extra={value} />
        ) : (
          <span>Add possible characters to the sheet or write a house rule for this game.</span>
        )}
      </section>
      {open && (
        <EditBootlegger
          script={script}
          extra={value}
          required={required}
          close={() => setOpen(false)}
          change={change}
        />
      )}
    </>
  );
}

function EditBootlegger({
  script,
  extra,
  required,
  close,
  change,
}: {
  script: Script;
  extra: Bootlegger;
  required: string[];
  close: () => void;
  change: (next: Bootlegger) => void;
}) {
  const [rulesTab, setRulesTab] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const library = useSettings((s) => s.houseRules);
  const remember = useSettings((s) => s.rememberHouseRule);
  const { characterIds, rules } = extra;
  const saved = [...new Set([...library, ...rules])];
  const text = draft.trim();
  const choices = supplementChoices(script.id, script)
    .map(getCharacter)
    .filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  const toggleRule = (rule: string) => change({ ...extra, rules: toggle(rules, rule) });
  const go = (tab: boolean) => {
    setRulesTab(tab);
    body.current?.scrollTo(0, 0);
  };
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Bootlegger">
      <div className="bl-head">
        <div className="row">
          <CharacterToken character={getCharacter('bootlegger')} size={40} tight />
          <div className="grow">
            <strong>Bootlegger</strong>
            <div className="muted">{script.name}</div>
          </div>
          <button className="primary" onClick={close}>
            Done
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Bootlegger options">
          <button aria-pressed={!rulesTab} onClick={() => go(false)}>
            Characters · {characterIds.length}
          </button>
          <button aria-pressed={rulesTab} onClick={() => go(true)}>
            Rules · {rules.length}
          </button>
        </div>
      </div>
      <div className="overlay-body bl-body" ref={body}>
        {rulesTab ? (
          <>
            <div>
              Read each selected rule aloud before play. You decide how to apply it at the table.
            </div>
            <form
              className="card angel-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!text || rules.includes(text) || rules.length >= 50) return;
                remember(text);
                toggleRule(text);
                setDraft('');
              }}
            >
              <label htmlFor="house-rule">
                <strong>New house rule</strong>
              </label>
              <textarea
                id="house-rule"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={600}
                rows={3}
                placeholder="What changes, and when does it apply?"
              />
              <button type="submit" disabled={!text || rules.includes(text) || rules.length >= 50}>
                {rules.includes(text) ? 'Already selected' : 'Save here & use'}
              </button>
            </form>
            <div>
              <strong>Saved at this location</strong>
              <div className="muted">Tap a rule to include it or leave it out of this game.</div>
            </div>
            {rules.length >= 50 && <small>Choose up to 50 house rules per game.</small>}
            {saved.length === 0 && <small className="muted">No saved rules here yet.</small>}
            {saved.map((rule) => (
              <button
                key={rule}
                className="bl-rule bl-pick"
                aria-pressed={rules.includes(rule)}
                disabled={!rules.includes(rule) && rules.length >= 50}
                onClick={() => toggleRule(rule)}
              >
                <span aria-hidden="true">{rules.includes(rule) ? '✓' : '○'}</span>
                <span>{rule}</span>
              </button>
            ))}
          </>
        ) : (
          <>
            <div>
              Keep the whole {script.name} sheet. Add official characters from the other playable
              scripts. Pick the actual bag separately.
            </div>
            <input
              type="search"
              aria-label="Find an extra character"
              placeholder="Find an extra character"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {required.length > 0 && (
              <small className="muted">
                To remove a locked character, first take it out of the bag, the bluffs or the
                Drunk’s token.
              </small>
            )}
            {choices.length > 0 ? (
              <CharacterGrid
                compact
                choices={choices.map((character) => ({
                  character,
                  selected: characterIds.includes(character.id),
                  disabled: required.includes(character.id),
                  ...(required.includes(character.id) && { note: 'In use' }),
                }))}
                onPick={(c) => change({ ...extra, characterIds: toggle(characterIds, c.id) })}
              />
            ) : (
              <p className="muted">
                No other playable character matches. Characters on the original sheet are already
                available.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

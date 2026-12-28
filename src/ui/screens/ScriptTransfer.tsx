import { useState } from 'react';
import type { Script } from '../../data/scripts';
import { scriptFile } from '../../data/scripts/custom';
import { fileLimit, importScript, type ScriptDraft } from '../../data/scripts/import';
import { Sheet } from '../components/Sheet';

export function ImportSheet({
  load,
  close,
  replace,
}: {
  load: (draft: ScriptDraft) => void;
  close: () => void;
  replace: boolean;
}) {
  const [text, setText] = useState('');
  const [error, fail] = useState('');
  const [reading, setReading] = useState(false);
  const open = async (file: File) => {
    fail('');
    setText('');
    if (file.size > fileLimit) {
      fail('Choose a JSON file under 256 KB.');
      return;
    }
    setReading(true);
    try {
      setText(await file.text());
    } catch {
      fail('Couldn’t read this file. Try pasting its contents.');
    } finally {
      setReading(false);
    }
  };
  return (
    <Sheet label="Import script" onClose={close}>
      <h2>Import script</h2>
      <p className="script-hint">
        Copy the JSON or download a script from either site. You’ll review it here before saving.
      </p>
      <div className="sheet-links">
        <a
          href="https://script.bloodontheclocktower.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Official Script Tool ↗
        </a>
        <a href="https://www.botcscripts.com/" target="_blank" rel="noopener noreferrer">
          BOTC Scripts ↗
        </a>
      </div>
      <input
        type="file"
        className="json-file"
        aria-label="Choose JSON file"
        accept=".json,application/json"
        disabled={reading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void open(file);
          e.target.value = '';
        }}
      />
      <textarea
        aria-label="Script JSON"
        placeholder="Or paste script JSON here…"
        className="script-json"
        value={text}
        disabled={reading}
        onChange={(e) => {
          fail('');
          setText(e.target.value);
        }}
      />
      <p className="script-hint">
        Only the name, author and character IDs are imported. Custom rules and artwork stay out.
      </p>
      {replace && <p className="unavailable">Importing will replace your unsaved edits.</p>}
      {error && (
        <p className="unavailable" role="alert">
          {error}
        </p>
      )}
      <div className="script-actions">
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          disabled={!text.trim() || reading}
          onClick={() => {
            try {
              load(importScript(text));
            } catch (e) {
              fail(e instanceof Error ? e.message : 'Check the script JSON.');
            }
          }}
        >
          {replace ? 'Replace draft' : 'Review script'}
        </button>
      </div>
    </Sheet>
  );
}

export function ExportScript({ script }: { script: Script }) {
  const [copied, setCopied] = useState(false);
  const [fallback, show] = useState(false);
  const json = scriptFile(script);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
    } catch {
      show(true);
    }
  };
  return (
    <>
      <button className="link-button" onClick={() => void copy()}>
        {copied ? 'JSON copied' : 'Copy JSON'}
      </button>
      <a
        href={'data:application/json;charset=utf-8,' + encodeURIComponent(json)}
        download={script.name + '.json'}
      >
        Export JSON ↓
      </a>
      {fallback && (
        <textarea
          aria-label="Copy script JSON"
          className="script-json"
          readOnly
          value={json}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}

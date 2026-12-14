// Install instructions after the first order (DR-22). iOS has no install prompt:
// Share -> Add to Home Screen. Android/Chromium: our button triggers the saved prompt.
import { useEffect, useRef, useState } from 'react';
import { canPromptInstall, isIOS, onInstallAvailable, promptInstall } from '../../lib/install';

export function InstallSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [canPrompt, setCanPrompt] = useState(canPromptInstall());
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    return onInstallAvailable(() => setCanPrompt(true));
  }, []);
  const ios = isIOS();
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="install-title" onClose={onClose}>
      <h2 id="install-title">Add Unify to your Home Screen</h2>
      <p>Open Unify like an app next time, and browse the menu even offline.</p>
      {ios ? (
        <ol>
          <li>Tap the <strong>Share</strong> button in Safari (the square with an arrow).</li>
          <li>Scroll and tap <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong>.</li>
        </ol>
      ) : canPrompt ? (
        <p><button className="btn" onClick={async () => { await promptInstall(); ref.current?.close(); }}>Install Unify</button></p>
      ) : (
        <ol>
          <li>Open your browser menu (⋮).</li>
          <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
        </ol>
      )}
      <form method="dialog"><button className="btn btn-secondary">Not now</button></form>
    </dialog>
  );
}

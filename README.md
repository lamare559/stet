# Stet

A free, local-first, system-wide desktop writing assistant inspired by Swiss modernism (Braun / Dieter Rams). Zero cloud subscriptions.

## Features

- **Real-Time Linting (`harper.js` WASM):** Sub-10ms spelling, grammar, passive voice, and wordiness underlines inside a distraction-free TipTap writing studio, with one-click fixes and a local personal dictionary.
- **Local AI Rewrites & Tone Modes (Ollama):** Connects to `http://localhost:11434` for *Fix Grammar Only*, *Concise*, *Executive / Formal*, *Friendly*, and *Persuasive* rewrites with word-level diff previews and tone detection.
- **System-Wide Floating HUD (Tauri v2):** Lives in the OS system tray. Highlight text in any external app, press `Alt + Shift + G`, review/rewrite in the compact HUD, and click **Replace in App** to paste back and restore your previous clipboard.

## Development

```bash
npm install
npm test
npm run dev        # Web Writing Studio preview
npm run tauri dev  # Full desktop app with tray & global hotkey
npm run tauri build
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design details.

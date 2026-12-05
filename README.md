# jetEscape – ESCAPE.EXE: The Kodee Rescue

Mobile-first, offline-capable ASCII escape room za JetBrains štand na studentskom hakatonu.
Igrač skenira QR kod, prolazi intro → forest → pond → cave rešavajući programerske zagonetke na telefonu
i na kraju dobija jedan od tri kraja. Zajednički ekran na štandu prikazuje top listu.
Pravi se uz JetBrains Air.

- Specifikacija (izvor istine): [`docs/brief.md`](docs/brief.md)
- Ideja i dnevnik rada: [`docs/solution.md`](docs/solution.md)
- Uputstva za agente: [`AGENTS.md`](AGENTS.md)

## Struktura

```
apps/web         Vite + Canvas 2D klijent, booth i admin ekrani   (još placeholder)
apps/server      Express + SQLite API                             (još placeholder)
packages/shared  tipovi, izazovi, evaluatori, scoring, endings    (još placeholder)
tests/           unit / integration / e2e
```

## Komande (trenutno rade)

Potreban je Node.js sa npm-om.

```sh
npm install          # instalira zavisnosti (za sada samo TypeScript) i linkuje workspace pakete
npm run typecheck    # tsc -b kroz sve pakete
npm run build        # isto, piše dist/ u svakom paketu
npm run clean        # briše build izlaz
```

Konfiguracija servera: kopiraj `.env.example` u `.env` (server još ne postoji).

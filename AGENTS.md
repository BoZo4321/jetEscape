# jetEscape – ESCAPE.EXE: The Kodee Rescue

Uputstva za sve AI agente na ovom projektu.

## Izvor istine

- Izvor istine je `docs/brief.md`. Ako nešto nije u njemu, **pitaj, ne izmišljaj**.
- Stavke označene kao *Proposed* / *Open* u brief-u nisu konačne; ne tretiraj ih kao odluke bez potvrde.
- PDF-ove u `docs/` ne čitaj.

## Na početku sesije

1. Pročitaj `docs/solution.md` (ideja + dnevnik rada prethodnih sesija).
2. Iz `docs/brief.md` pročitaj samo sekcije bitne za svoj zadatak.
3. Proveri u dnevniku da neko već ne radi isto.

## Uloga i zadatak

Ulogu i zadatak dobijaš u prvoj poruci sesije. Radi samo na tome i ne menjaj delove koda koji pripadaju drugom zadatku.

## Struktura i vlasništvo

npm workspaces monorepo (bez Nx/Turborepo):

| Paket | Sadržaj | Pravila |
|---|---|---|
| `packages/shared` | tipovi, šeme, sadržaj izazova, evaluatori, scoring, endings, engine reducer | Front i server ga samo uvoze. Menja se samo kad je to eksplicitno zadatak. Bez browser-only i Node-only importa (čist TS). |
| `apps/server` | Express + SQLite: API, baza, admin, statistika | Zvanični skor se uvek preračunava preko evaluatora iz `shared`. |
| `apps/web` | Vite + Canvas 2D (ASCII svet) + vanilla TS/HTML/CSS overlay-i; booth i admin ekrani | UI šalje akcije reduceru, nikad direktno ne menja skor. |
| `tests/{unit,integration,e2e}` | testovi | |

## Stack i ograničenja (iz brief-a)

- TypeScript svuda (strict, `tsconfig.base.json`).
- Frontend: Vite, Canvas 2D, vanilla TS overlay-i. Backend: Node.js + Express, SQLite. Booth: HTTP polling 2–3 s.
- Offline: service worker (Workbox ili vite-plugin-pwa), localStorage snapshot + outbox.
- Validacija/testovi: Zod (ili ekvivalent), Vitest, Playwright.
- **Zabranjeno za MVP:** React, Phaser, Unity, MongoDB, Redis, mikroservisi, korisnički nalozi, stvarno izvršavanje Git/Python/Kotlin koda ili proizvoljnog regex-a, runtime CDN zavisnosti.
- Nove zavisnosti ne dodaji bez pitanja, osim onih koje brief eksplicitno navodi (gore).

## Paralelni rad

- Svaka sesija radi u svojoj git grani ili worktree-u, nikad direktno na `main`.
- Merge u `main` radi čovek posle pregleda.

## IDE alati

Za pretragu koda, proveru grešaka (`get_file_problems`), refaktorisanje i pokretanje koristi `jetbrains_air_ide` `execute_tool`, ne samo grep i čitanje fajlova.

## Na kraju rada (obavezno)

1. Pokreni testove ako postoje (`npm test`) i proveri tipove (`npm run typecheck`).
2. **Dopiši** (ne prepisuj postojeće) kratak unos na kraj odeljka „Dnevnik rada” u `docs/solution.md`:

```markdown
### <datum> – <uloga> – <kratak naziv zadatka>
- Urađeno: ...
- Odluke i zašto: ...
- Sledeći korak: ...
```

Unos neka bude kratak, jer ga svaki sledeći agent čita.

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
apps/web         Vite + Canvas 2D igra (/), admin ekran (/admin), service worker za offline
apps/server      Express + SQLite (node:sqlite) API, servira i build igre
packages/shared  tipovi, izazovi, evaluatori, scoring, endings, reducer
tests/           unit / integration
scripts/         TS loader za pokretanje servera bez prevođenja
```

## Komande

Potreban je Node.js 22.13 ili noviji (zbog `node:sqlite`).

```sh
npm install                 # zavisnosti
npm test                    # Vitest
npm run typecheck           # tsc -b kroz sve pakete

# razvoj: dva terminala, igra na http://localhost:5173 (test pomoćnici uključeni)
npm run server
npm run dev -w apps/web

# kao na događaju: sve na http://localhost:8787 (/, /admin, /api)
npm run build
npm start

npm run reset-event         # nova lista (novi event); stari rezultati ostaju u bazi
```

Env promenljive servera: `PORT` (8787), `DB_PATH` (`jetescape.db`), `WEB_DIST` (`apps/web/dist`).
Build: `VITE_TEST=true|false` (podrazumevano uključeno u dev-u, isključeno u build-u).

## Dan događaja (dupli klik)

Jednom na laptopu: [Node.js](https://nodejs.org) 22.13+ i `winget install --id Cloudflare.cloudflared`.

| Fajl | Kada |
|---|---|
| `Pokreni.bat` | Svaki dan: podiže igru preko interneta (tunel) i otvara admin sa QR kodom. |
| `Pokreni - lokalno (bez interneta).bat` | Nema interneta: telefoni i laptop moraju biti na istom Wi-Fi-ju (ili hotspotu laptopa). |
| `Pokreni - novi event.bat` | Prvi dan novog job fair-a: prazna lista, stari rezultati ostaju u bazi. |
| `Pokreni - force build.bat` | Kad igra ne prikazuje poslednje izmene. |

- Admin se otvara sam; adresa je upisana i u `ADRESA.txt`. Igrači skeniraju QR sa admin ekrana.
- **Prozor ne zatvarati do kraja događaja.** Zatvaranje prozora gasi igru; novi start sa tunelom = nova adresa i stari QR više ne radi.
- Bez interneta prozor piše „čekam internet konekciju” i nastavlja sam kad internet stigne. Ako interneta nema, zatvori prozor i klikni lokalni fajl.
- Lokalni režim: pri prvom pokretanju Windows pita za firewall – dozvoli „Private networks”. Igra radi dok su telefoni na istom Wi-Fi-ju (nema offline keša na telefonu).
- Kad nešto ne radi: `logs/start.log`.
- Mac: `node scripts/start.mjs` (opcije `--local`, `--reset`, `--rebuild`).

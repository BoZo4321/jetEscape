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

## Dan događaja (laptop + Cloudflare Tunnel)

Jednom: `winget install --id Cloudflare.cloudflared`

1. `npm run build`, pa `npm start` (terminal 1).
2. `npm run tunnel` (terminal 2) – ispiše adresu `https://….trycloudflare.com`.
3. Na laptopu otvori **tu** adresu + `/admin` (ne localhost), da bi QR vodio na javnu adresu.
4. Igrači skeniraju QR; posle prvog učitavanja igra radi i bez mreže, a rezultat se šalje kad se veza vrati.

**Tunel ne gasiti do kraja događaja.** Novi start = nova adresa: telefoni koji su skenirali stari QR,
a još nisu poslali rezultat, šalju ga na staru adresu i on ne stiže. Kratak pad mreže je u redu
(tunel se sam ponovo poveže na istu adresu). Baza (`jetescape.db`) je na laptopu i ne zavisi od tunela.

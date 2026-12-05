# Zadatak: BoothBait – igra za JetBrains štand

Sažetak prezentacije iz `docs/` (hakaton, JetBrains). Original otvaraj samo za detalje.

## Scenario
- Studentski hakaton, 500 učesnika, 24 sata. Štand ima sto, plišane Kodee igračke i nalepnice.
- Prošlogodišnja igra ne radi, a treba napraviti novu.

## Zahtevi za igru
- **Pažnja za 5 sekundi:** igra mora biti jasna sa 10 metara.
- **Runde od oko 5 minuta**, da se igra tokom celog događaja (24 h).
- **Igra za grupu:** telefoni su kontroleri, a svi gledaju zajednički ekran. Lako se uključiti, zabavno je i gledati.
- **Brza smena igrača:** kratki potezi.
- **Lako upravljanje za tim bez tehničkog znanja:** pokretanje jednim klikom, lak reset, jednostavna podešavanja (događaj, težina, nagrade) i statistika uživo.
- **JetBrains alati u igri:** prirodno prikazati IntelliJ IDEA / PyCharm / WebStorm (refaktorisanje, inspekcije, prečice).

## Ideje iz prezentacije (nisu obavezne)
- **Van ekrana:** potraga za QR kodovima po prostoru, upravljanje kamerom ili gestovima, rekviziti povezani sa softverom.
- **Alati za programere 2031:** igrači smišljaju buduće alate, glasaju ili se klade, a najluđe ideje idu na ekran.
- **Slobodna tema:** privući prolaznike, započeti razgovor o JetBrains-u, zabeležiti koga je tim upoznao.

## Obavezno
- Igra se pravi uz **JetBrains Air** (agenti u IDE-u), a u demou treba pokazati kako je Air korišćen.

## Ocenjivanje
| Kriterijum | Težina | Šta se traži |
|---|---|---|
| Tehnička realizacija | 25% | Čista arhitektura; radi sa mnogo igrača, uz slab Wi-Fi i posle restarta. **Bonus: radi bez interneta.** |
| Igrivost | 25% | Odmah jasno, zabavno za gledanje, igrači žele još jednu rundu. |
| Upotreba JetBrains Air-a | 15% | Agenti rade konkretan posao, a tim ih usmerava i pregleda. **Bonus: više agenata.** |
| Upravljanje igrom | 15% | Jedan klik za start, reset, podešavanja događaja, težine i nagrada, osnovna statistika. |
| Štand i JetBrains alati | 10% | Kratke runde, ravnomerna smena igrača, prirodna primena JetBrains alata. |
| Prezentacija i demo | 10% | Jasan koncept, uverljiv prikaz, demo radi uživo. |

## Saveti iz prezentacije za rad sa agentima
- Paralelne sesije sa jasnim odgovornostima: npr. jedna sesija implementira, druga pregleda i pokreće testove.
- Alternativna rešenja porediti u zasebnim git radnim stablima (worktree), pa preuzeti bolje.
- Programer definiše kriterijume uspeha i pregleda diff; agenti koriste IDE alate (pokretanje, debug) preko MCP-a.

# De lichtjes van nummer 4

Een speurtocht voor onze kinderen door ons huis in Maarssen. Het spel werkt in de browser op telefoon, tablet en computer.

## Zo werkt het spel

1. Je begint in de straat. Kijk rond, loop met de pijlen en bel aan bij nummer 4.
2. In huis tik je op de vloer om te lopen. Op de computer kan het ook met de pijltjestoetsen.
3. Munten openen de tuin, de trap en de kamers. Je geeft ze niet uit, dus je kunt nooit vastlopen.
4. In elke kamer wacht een klein spelletje. Daarmee verdien je een lichtje en vijf munten.
5. Bij elk lichtje stelt het huis een vraag. Schrijf of teken je herinnering voor je eigen boek.
6. Heb je alle zestien lichtjes? Dan wordt het avond en gaan alle ramen van nummer 4 aan.

## Online zetten

Ga in GitHub naar **Settings**, dan **Pages**. Kies **Deploy from a branch**, branch **main** en map **/ (root)**, en klik op **Save**.
Na een paar minuten staat het spel op https://jk-developing.github.io/house-game/

## Eigen herinneringen toevoegen

Open `herinneringen.js`. Per plek kun je de vraag aanpassen en een verhaaltje of foto van papa en mama toevoegen.

Deze repository is openbaar. Wat je in dat bestand zet, kan iedereen lezen.
Wat de kinderen in het spel schrijven en tekenen blijft op hun eigen apparaat. Via "Bewaar het boek" maak je er een bestand van.
Wis je de browsergegevens, dan is het boek op dat apparaat weg.

De namen van de katten staan ook in `herinneringen.js`.

## Bestanden

| Bestand | Inhoud |
| --- | --- |
| `herinneringen.js` | Vragen, verhaaltjes en foto's |
| `assets/spel.js` | Het spel: straat, lopen, munten, boek |
| `assets/spelletjes.js` | De kleine spelletjes |
| `assets/motor.js` | Tekent het huis in 3D |
| `bron/bouw-wereld.mjs` | Bouwt het huis: `node bron/bouw-wereld.mjs` |

Lettertype: Outfit, SIL Open Font License, zie `assets/fonts/OFL.txt`.

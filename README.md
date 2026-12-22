# Urlaubsplaner

PWA für die Urlaubsplanung: Bundesland wählen, Tage markieren, Anträge und Resttage im Blick behalten.
Die App rechnet Feiertage, Wochenenden und Teilzeit heraus und schlägt Brückentage vor.
Alle Daten liegen nur im Browser (localStorage).

```bash
npm install
npm run dev        # http://localhost:5180
npm test           # Feiertage, Berechnung, Speicher
npm run build      # fertige App in dist/
npm run preview    # dist/ testen, auch offline: http://localhost:5181
```

## Aufs Handy

`dist/` auf einen beliebigen statischen Webspace mit HTTPS legen, dort im Handy-Browser öffnen
und „Zum Home-Bildschirm“ wählen. Ohne HTTPS funktionieren Installation und Offline-Modus nicht.

## Feiertage ändern

Alle Regeln stehen in `src/lib/holidays.ts`. Sie gelten ab 2023. Neue Landesfeiertage dort ergänzen.

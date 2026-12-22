# Urlaubsplaner

PWA für die Urlaubsplanung: Bundesland wählen, Tage markieren, Anträge und Resttage im Blick behalten.
Die App rechnet Feiertage, Wochenenden und Teilzeit heraus und schlägt Brückentage vor.
Alle Daten liegen nur im Browser (localStorage).


## Aufs Handy

auf einen beliebigen statischen Webspace mit HTTPS legen, dort im Handy-Browser öffnen
und „Zum Home-Bildschirm“ wählen. Ohne HTTPS funktionieren Installation und Offline-Modus nicht.

## Feiertage ändern

Alle Regeln stehen in `src/lib/holidays.ts`. Sie gelten ab 2023. Neue Landesfeiertage dort ergänzen.

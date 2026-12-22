# Bomba

Igra za 2 do 8 igrača: reci odgovor iz kategorije i baci bombu dalje pre nego što eksplodira.
Nema servera. Browser domaćina vodi partiju, a ostali se povezuju na njega preko WebRTC-a (PeerJS).

## Pokretanje

```
npm install
npm run dev
npm test
```

Za probu na jednom računaru otvori link sobe u drugoj kartici: svaka kartica je poseban igrač.

## Objava na GitHub Pages

1. Napravi prazan repo na GitHub-u i pošalji kod na granu `main`.
2. U repou: Settings > Pages > Source: **GitHub Actions**.
3. Svaki sledeći push testira i objavljuje igru (`.github/workflows/deploy.yml`).
   Ako je prvi pokušaj pao jer Pages još nije bio uključen, pokreni ga ponovo iz kartice Actions.

## Pravila

- Bomba je kod igrača na potezu. Tačan odgovor je baca sledećem, a svaki sledeći potez u rundi je malo kraći.
- Kad fitilj izgori, gubiš život i počinje nova kategorija.
- Retkost odgovora (5-95) puni traku ispod srca. Puna traka je novi život, najviše tri.
- Domaćin može da prizna odbijen odgovor, i tokom poteza i odmah posle eksplozije.

## Kategorije

Svaki JSON u `src/kategorije` automatski ulazi u igru:

```json
{
  "id": "voce",
  "pitanje": "Voće",
  "odgovori": [{ "naziv": "Jabuka", "sinonimi": [], "retkost": 5, "poznat": true }]
}
```

- Ćirilica, kvačice, đ/dj, ijekavica i sitne greške ne idu u sinonime, to rešava `src/game/tekst.ts`.
- `"prezime": true` na nivou kategorije priznaje i samo prezime.
- `poznat` odgovori se prikazuju kao primeri posle eksplozije.
- `npm run kategorije` ponovo pravi postojeće kategorije iz Wikidate, Wikipedije i ručnih spiskova u `scripts/poznati.mjs`,
  pa ručne izmene tih JSON fajlova nestaju. Ispravke zato upisuj u `poznati.mjs`.

- Izvor svake kategorije piše u njenom JSON-u, u polju `izvor`. Liste sa Wikipedije su pod licencom CC BY-SA 4.0.

## Raspored koda

- `src/game`: pravila i provera odgovora, bez mreže i browsera, pa mogu da se presele na server
- `src/net`: domaćin, gost i poruke između njih
- `src/ui`: ekrani, bomba i zvuk

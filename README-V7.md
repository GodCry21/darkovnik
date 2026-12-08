# Dárkovník V7 — FE + BE pro produkční data

**Nejdřív si přečtěte `NASAZENI-V7-PRODUKCE.md`.** Neprovádějte nový reset databáze; projekt je určen pro aktualizaci existující produkční instalace.

## Změny

- Upozornění `+N` pro nová sdílená přání ve skupinách a první pozice nových položek při výchozím řazení; stav podle účtu a skupiny.
- Volba „Chci přesně tento produkt“, u ostatních odkaz funguje jako inspirace.
- Obdržená přání ve zvláštní záložce, u ostatních plně obdržená skrytá. Zjednodušení kusových přání.
- Nápad/problém přes formulář, uložený a e-mailem směrovaný provozovateli (`APP_OWNER_EMAIL`).
- Volitelné přezdívky po skupinách s kontrolou oprávnění.
- „Moje přání ve skupině“; stejný název „Svátek“ s různou barvou podle typu.
- Sjednocené vyhledávací a výběrové prvky, light/dark.
- Sloučení opakovaných kalendářových událostí napříč skupinami; samostatné vlastní události zůstávají oddělené.
- E-mailové preference v profilu; pozvánky vždy povinné. HTML šablony e-mailů a samostatný trigger zpětné vazby.
- Zachované jednotlivé potvrzované odhalování souhrnu rezervací bez identity kupujících.
- Nové tabulky `GroupReads`, `Feedback` a přídavné sloupce v existujících tabulkách. Migrace s automatickou zálohou.

## Struktura

`src/` – React frontend. `apps-script/Code.gs` – backend. `apps-script/Bridge.html` – bezpečný komunikační most. `apps-script/appsscript.json` – manifest, editujte v Apps Scriptu přes Nastavení projektu. `.github/workflows/` – automatické publikování GitHub Pages. `tests/` – automatické testy.

## Lokální testy

```sh
npm ci
npm test
npm run build
```

Pokud ve vašem prostředí nefunguje `npm run build` kvůli platformně chybějícím volitelným závislostem Rollupu, použijte čistou instalaci npm a sledujte GitHub Actions. Neřešte to kopírováním linuxového `node_modules` ze ZIPu (není součástí tohoto balíčku).

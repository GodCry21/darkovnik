# Dárkovník V7 — BEZPEČNÉ NASAZENÍ NA OSTRÁ DATA

**POZOR: aplikace už běží nad produkčními daty. Nezakládat novou databázi, neměnit `SHEET_ID`, nespouštět žádný `createFreshDatabase...` ani nemažte listy Google Sheets.** V7 obsahuje *samostatnou nedestruktivní migraci* a odstranil dřívější funkci pro vývojový reset.

## A. Před nasazením: záloha a kontrola

1. V Google Apps Scriptu si **ručně zazálohujte aktuální `Code.gs`, `Bridge.html`, `appsscript.json` a Script Properties** (hodnoty tajných klíčů nesdílejte). Poznamenejte si ID původního sešitu (`SHEET_ID`) a adresu aktuálního nasazení `/exec`.
2. V Google Sheets vytvořte *samostatnou kopii* celé ostré databáze (`Soubor → Vytvořit kopii`), jako druhou, nezávislou zálohu. Zkontrolujte, že v kopii jsou údaje a rezervace. Tuto kopii nepřipojujte k aplikaci.
3. V Google Apps Scriptu aktualizujte zdroj `apps-script/Code.gs`, `Bridge.html` a manifest (manifest se zapíná v Nastavení projektu → Zobrazit `appsscript.json`). **Zatím NENASAZUJTE novou verzi webové aplikace.** Stávající publikovaná verze bude dál běžet nad existujícími daty.
4. Z editoru Apps Scriptu spusťte **`previewV7Migration()`**. V protokolu se zobrazí seznam chybějících sloupců/listů. Tato funkce **nic nemění**. Pokud vyhodí chybu o pořadí sloupců, ZASTAVTE POSTUP; nenahrazujte ani nemažte hlavičky ručně.
5. Až plán odpovídá očekávání, spusťte **`migrateProductionV7()`**. Před úpravou hlaviček se nejdřív vytvoří další *automatická úplná záloha* sešitu na vašem Google Drive. Adresa se zapíše do protokolu a do návratové hodnoty. Uložte si ji. Migrace doplňuje pouze nové listy a sloupce na konec stávajících; existující řádky se nemazají ani nepřepisují. `SHEET_ID` se nepřepíná.
6. Spusťte znovu `previewV7Migration()`: očekávaný výsledek `changes: []`. Zkontrolujte počty řádků v původních listech `Users`, `Groups`, `Members`, `Gifts`, `Shares`, `Reservations`, `Conversations`, `Messages`.

**Pokud dojde k chybě během migrace, nepublikujte V7.** Přečtěte protokol, ověřte zálohu. Migrace je opakovatelná, ale pokud jsou změny nejasné, nejprve je analyzujte.

## B. Konfigurace e-mailů

V Nastavení projektu → Vlastnosti skriptu zachovejte všechny původní hodnoty. Doplňte:

| Název | Hodnota |
|---|---|
| `APP_OWNER_EMAIL` | E-mail provozovatele Dárkovníku pro zpětnou vazbu |
| `APP_URL` | Úplná HTTPS adresa frontendu, např. `https://ucet.github.io/darkovnik/` |

Ponechte `SHEET_ID`, `GOOGLE_CLIENT_ID`, `FRONTEND_ORIGIN` i další existující nastavení beze změny. `APP_OWNER_EMAIL` se nikde nevystavuje klientskému JavaScriptu.

Spusťte `setupTriggers()`; pokud existují triggery `sendQueuedAlerts` a `sendReminders`, nebudou se duplikovat. Nově vznikne `sendQueuedFeedback`. Zkontrolujte obrazovku **Spouštěče** a **Spuštění**, zda běhy nehlásí chyby. Pozvánky chodí přímo při odeslání; ostatní e-maily jsou plánované, nejčastěji do 10 minut. Zpětná vazba se neodešle, pokud `APP_OWNER_EMAIL` chybí (zůstane ve frontě).

## C. Nasazení backendu a frontendu

1. Apps Script → **Nasadit → Spravovat nasazení → Upravit → Nová verze → Nasadit**. Udržujte původní adresu `/exec`; nepřepisujte oprávnění nasazení. Nastavení typu spuštění a přístupu zachovejte dle původní fungující instalace.
2. Ve své GitHub složce nejdřív zazálohujte/commitněte současný funkční frontend. Poté aktualizujte soubory z tohoto balíčku (především `src`, `package.json`, `package-lock.json`, `.github/workflows`). **Zachovejte původní `.git`**. Nepřenášejte žádný `node_modules` z jiného počítače.
3. Na GitHubu zachovejte GitHub Actions variables `VITE_GAS_URL` (původní `/exec`) a `VITE_GOOGLE_CLIENT_ID`. Zkontrolujte **Settings → Pages → Source: GitHub Actions**.
4. Proveďte `git add . && git commit -m "Darkovnik V7 produkcni upgrade" && git push origin main`.
5. Sledujte GitHub → **Actions**. Až je build zelený, otevřete stránku na počítači i mobilu. Pokud build selže, stávající produkční frontend nepřepisujte ručně neověřeným `dist`.

`apps-script/Index.html` se nepoužívá jako frontend produkčního Dárkovníku; v tomto předání jej záměrně nedodáváme. Při GitHub Pages běží frontend samostatně a Apps Script slouží přes `Bridge.html` jako backend.

## D. Povinné testy před běžným používáním

- Přihlášení stávajícího uživatele; ověřte původní přání, skupiny, rezervace a zprávy.
- Druhý uživatel: sdílet nové přání a zkontrolovat `+1` u skupiny, otevření skupiny a přechod nového přání na první místo.
- Přezdívka: člen mění svoji, správce mění ostatní; ne-správce nesmí změnit jiného uživatele.
- Přesný produkt / pouze inspirace při vytváření a editaci přání.
- Obdržené přání: zmizí ze seznamu ostatních, majitel ho vidí v záložce „Obdržená“.
- Jeden kus: bez dialogu pro počet při rezervaci i označení obdržení.
- Kalendář: duplicitní narozeniny stejného člena a stejný svátek přes dvě skupiny se zobrazují jen jednou.
- Profil: změna e-mailových preferencí; pozvánky jsou vždy zapnuté.
- Anonymní zpráva: oznámení v aplikaci a následný e-mail dle preference; zkontrolovat i stav v `Alerts.emailStatus`.
- Feedback: odeslat nápad, ověřit řádek `Feedback` a e-mail na `APP_OWNER_EMAIL`.
- Projít mobilní obrazovku i dark mode. Zkontrolovat, že kartu přání lze upravovat i na šířce 390 px a input při psaní neztrácí fokus.

## E. Návrat zpět (rollback)

Když nový frontend nebo backend selže, obnovte **předchozí Git commit** frontendu a nasaďte předchozí známou funkční verzi Apps Scriptu. Migrace V7 je přídavná: dřívější backend většinou nové sloupce ignoruje, ale pokud došlo k následným změnám dat ve V7, vrácení celé tabulky ze zálohy by znamenalo **ztrátu všech nových zápisů po datu zálohy**. Proto obnovení záložního sešitu provádějte jen po zvážení, ne automaticky. Neměňte `SHEET_ID` bez kontroly.

## Omezení testování tohoto balíčku

21 backendových integračních testů na simulovaných Google službách prošlo. Samostatný HTML build prošel a kontrola UI v Chromium na 390/1366 px prošla. **Živé Google OAuth, Google Sheets, Apps Script triggery, e-mailová doručení a souběžné produkční rezervace nejsou v tomto prostředí otestovány.** Běžný Vite build zde blokuje chybějící linuxová závislost Rollupu v dodaných node_modules; GitHub Actions sestaví projekt po čisté instalaci `npm ci` a je nutné zkontrolovat její výsledek.

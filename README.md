# MEATER Dashboard Card v0.1.5 – offentlig beta

Uofficielt, selvstændigt Lovelace-dashboardkort til Home Assistant, inspireret af MEATER Desktop Widget. Kortet henter ikke selv data fra MEATER Cloud; det viser sensorer fra Home Assistants officielle MEATER-integration. Ingen ekstra konto, API-token eller baggrundsproces.

## Før installation

Tilføj **Meater** under Indstillinger → Enheder og tjenester → Tilføj integration. Følg [den officielle vejledning](https://www.home-assistant.io/integrations/meater/). Bluetooth-modeller kræver en aktiv MEATER-app i nærheden, logget ind på Cloud. Enheder med egen Wi-Fi skal være forbundet til Cloud.

## HACS

I HACS: vælg menuen med tre prikker → Custom repositories, indsæt repositoryets GitHub-adresse, og vælg Dashboard. Download kortet, genindlæs browseren, og tilføj **MEATER Dashboard Card** på dit dashboard.

Repository: https://github.com/TonnyBP/MEATER-Dashboard-Card

Installation fra det offentlige repository og automatisk registrering af ressourcen er verificeret i Home Assistant. Opdatering til næste version afventer praktisk test.

### Opdateringer gennem HACS (anbefalet)

HACS håndterer download og registrering af dashboardressourcen. Behold den ressource-URL, som Marketplace/HACS opretter automatisk. I den testede version af Home Assistant bruges `/local/community/` med et versions-ID, der skal ændres ved opdatering. Andre HACS-versioner kan bruge `/hacsfiles/`. Efter opdatering genindlæses betjeningspanelet, når HACS beder om det. En genstart af Home Assistant er ikke nødvendig og rydder ikke nødvendigvis browserens cache. Se [HACS' dokumentation om dashboardressourcer](https://www.hacs.dev/docs/use/repositories/type/dashboard/).

Ved overgang fra manuel installation til HACS fjernes den gamle `/local/meater-dashboard-card.js`-ressource (og eventuelt versionsparameter), så kortet ikke indlæses to gange. Behold selve kortets konfiguration.

## Manuel installation (også uden HACS)

Følg trinene i rækkefølge. HACS er ikke nødvendigt ved manuel installation.

### 1. Kontrollér MEATER-integrationen

1. Åbn Home Assistant.
2. Gå til **Indstillinger → Enheder og tjenester**.
3. Kontrollér, at den officielle **Meater**-integration er tilføjet. Hvis ikke, vælg **Tilføj integration**, søg efter Meater, og følg loginvejledningen.
4. Kontrollér, at MEATER-integrationen har registreret din probe, og at kernetemperaturen er tilgængelig. Tag om nødvendigt proben i brug og forbind den til MEATER Cloud.

### 2. Download dashboardkortet

1. Åbn [meater-dashboard-card.js](https://github.com/TonnyBP/MEATER-Dashboard-Card/blob/main/meater-dashboard-card.js).
2. Vælg **Download raw file** (downloadikonet).
3. Kontrollér, at filen hedder præcis `meater-dashboard-card.js`, ikke `meater-dashboard-card.js.txt`.

Filen kan downloades uden en GitHub-konto.

### 3. Kopiér filen til Home Assistant

1. Åbn Home Assistants konfigurationsmappe, eksempelvis via File editor eller Samba Share, hvis du allerede har en af dem installeret.
2. Find mappen, der indeholder `configuration.yaml`.
3. Åbn undermappen `www`. Hvis den ikke findes, skal du oprette den.
4. Kopiér den downloadede JavaScript-fil til `www`.
5. Kontrollér, at filen ligger på denne placering:

   `/config/www/meater-dashboard-card.js`

   Konfigurationsmappens navn kan variere afhængigt af filværktøjet; det er vigtigt, at `www` ligger ved siden af `configuration.yaml`.

6. **Kun hvis du lige har oprettet www-mappen:** Genstart Home Assistant én gang, så mappen bliver tilgængelig under /local/.

Læg aldrig adgangskoder eller tokens i www-mappen; filer herfra kan tilgås uden login.

### 4. Registrér JavaScript-filen som en dashboardressource

1. Åbn din brugerprofil i Home Assistant.
2. Aktivér **Avanceret tilstand**, hvis den ikke allerede er aktiveret.
3. Gå til **Indstillinger → Betjeningspaneler (Dashboards)**.
4. Klik på de tre prikker øverst til højre, og vælg **Ressourcer**.
5. Klik på **Tilføj ressource**.
6. Indtast URL: `/local/meater-dashboard-card.js?v=0.1.5` (brug altid den installerede versions nummer).
7. Vælg ressourcetypen **JavaScript-modul (JavaScript module)**.
8. Klik på **Opret/Gem**.
9. Genindlæs browseren (på Windows kan du bruge Ctrl+F5).

Har du allerede registreret den samme ressource, skal du ikke oprette endnu en.

### 5. Tilføj MEATER-kortet på dit dashboard

1. Åbn det dashboard, hvor du vil vise MEATER.
2. Vælg **Rediger dashboard** (blyanten eller menuen med tre prikker).
3. Klik på **Tilføj kort**.
4. Søg efter **MEATER Dashboard Card**.
5. Vælg kortet.
6. Har du én MEATER-probe, findes dens sensorer automatisk. Har du flere, vælger du den ønskede probe i listen.
7. Kontrollér, hvor mange af de seks sensorer der er fundet, og klik på **Gem**. Afslut dashboardredigeringen.

Hvis kortet ikke vises i kortvælgeren, kan du vælge **Manuelt** og bruge YAML-eksemplet under Konfiguration.

### 6. Kontrollér installationen

1. Kontrollér, at kortet viser din kernetemperatur.
2. Sammenlign med MEATER-appen.
3. Kontrollér måltemperatur, omgivelsestemperatur og tilberedningsstatus, når en tilberedning er i gang.
4. Kontrollér, at kortet opdateres, når Home Assistant modtager nye sensordata.
5. Hvis kortet viser "Ingen data", kontrollér den valgte sensor og MEATER Cloud-forbindelsen.

Hvis Home Assistant viser "Custom element doesn't exist", kontrollér filplaceringen og ressource-URL'en i trin 3–4, og genindlæs browseren igen.

Ved hver manuel opdatering skal du erstatte JavaScript-filen på samme placering, redigere den eksisterende ressource-URL til det nye versionsnummer (fx `/local/meater-dashboard-card.js?v=0.1.5`) og genindlæse browseren. Opret ikke dobbeltressourcer. Versionsparameteren forhindrer, at browseren genbruger den tidligere JavaScript-fil. Dette trin er nødvendigt ved manuel installation; kortet kan ikke selv opdatere sin ressource-URL, før den nye kode er indlæst.

## Konfiguration

Kortet finder automatisk sensorer fra den officielle MEATER-integration ved hjælp af Home Assistants enhedsregister. Omdøbte entiteter understøttes, og sensorer fra forskellige prober blandes ikke. Med én probe er det tilstrækkeligt at tilføje kortet og gemme. Ved flere prober vælges den ønskede probe i konfigurationen.

En automatisk YAML-konfiguration til én probe er:

```yaml
type: custom:meater-dashboard-card
```

Ved flere prober kan du vælge enheden i den grafiske editor; dens enheds-ID gemmes i konfigurationen som `probe`.

Eksisterende kort med manuelt valgte entiteter bevarer deres konfiguration. Vælg din probe i editorens liste for at skifte til automatisk registrering. Manuel konfiguration er stadig tilgængelig som avanceret alternativ (eksempelnavne skal erstattes med dine faktiske entity IDs):

```yaml
type: custom:meater-dashboard-card
title: MEATER LIVE
internal: sensor.meater_internal_temperature
ambient: sensor.meater_ambient_temperature
target: sensor.meater_target_temperature
cooking: sensor.meater_cooking
cook_state: sensor.meater_cook_state
remaining: sensor.meater_time_remaining
show_help: true
```

Time remaining skal være integrationens timestamp-sensor for forventet sluttid, ikke et antal minutter. Temperaturer vises i Celsius (Fahrenheit konverteres). Ét kort pr. probe; tilføj flere kort for flere samtidige prober.

Kortet viser om HA har tilgængelige temperaturdata, ikke om selve probens Cloud-data med sikkerhed er friske. Home Assistant bestemmer sensoropdateringerne. Behold MEATER-appens egne alarmer. 

## Seneste sensoropdatering

Fra v0.1.5 viser kortet tidspunkt og alder for kernetemperaturens HA-tilstand. `last_reported` bruges, hvis det er tilgængeligt, ellers `last_updated` eller `last_changed`. Tidsstemplet er kun informativt og er ikke et MEATER Cloud-tidsstempel. Den godkendte tilgængelighedslogik fra v0.1.1 er bevaret: alle værdier skjules, når kernetemperaturen bliver utilgængelig i Home Assistant. Uændrede temperaturer udløser ikke en kunstig offline-status. MEATER-integrationen kan være forsinket med at registrere en offline probe. Kortet viser derfor en fast forklaring: DATA TILGÆNGELIGE betyder, at Home Assistant har data, ikke nødvendigvis at proben stadig er online. Sidst kendte temperaturer kan vises, indtil afbrydelsen registreres. Versionsnummeret vises på kortet.

## Teststatus – offentlig beta

- Godkendt i en rigtig Home Assistant-installation med én fysisk probe: manuel installation, automatisk sensorregistrering, live-data under tilberedning, offline-visning og automatisk genforbindelse.
- 15 automatiske tests bestået, herunder adskillelse af flere prober i simulerede registre.
- Afventer praktisk test: flere samtidige fysiske prober, tidsstemplet i v0.1.5 og opdatering via Marketplace/HACS.

## Udvikling

Ingen eksterne JavaScript-afhængigheder. Kør npm test (Node 20+).

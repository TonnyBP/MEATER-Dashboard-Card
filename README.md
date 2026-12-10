# MEATER Dashboard Card

Seneste udgivelse: [v0.1.8](https://github.com/TonnyBP/MEATER-Dashboard-Card/releases/latest).

Uofficielt, selvstændigt Lovelace-dashboardkort til Home Assistant, inspireret af MEATER Desktop Widget. Kortet henter ikke selv data fra MEATER Cloud; det viser sensorer fra Home Assistants officielle MEATER-integration eller [MEATER Enhanced](https://github.com/TonnyBP/MEATER-Enhanced-Integration). Ingen ekstra konto, API-token eller baggrundsproces.

## Før installation

Vælg én integration: **Meater** (følg [den officielle vejledning](https://www.home-assistant.io/integrations/meater/)) eller **[MEATER Enhanced](https://github.com/TonnyBP/MEATER-Enhanced-Integration)** (anbefalet til Cloud-status og diagnostik). Bluetooth-modeller kræver en aktiv MEATER-app i nærheden, logget ind på Cloud. Enheder med egen Wi-Fi skal være forbundet til Cloud.

## HACS

1. Åbn **Indstillinger → Marketplace (HACS)**.
2. Vælg de tre prikker → **Brugerdefinerede repositorier** (Custom repositories).
3. Indsæt `https://github.com/TonnyBP/MEATER-Dashboard-Card` og vælg kategorien **Dashboard/Betjeningspanel**.
4. Tilføj repositoryet, åbn **MEATER Dashboard Card** og installér seneste udgivelse.
5. Genindlæs browseren, og tilføj kortet som beskrevet i trin 5 nedenfor. Ressourcen registreres automatisk.
6. Ved overgang fra manuel installation: Fjern kun den gamle manuelt registrerede ressource `/local/meater-dashboard-card.js` under Betjeningspaneler → Ressourcer. Behold Marketplace-ressourcen.

Kortet er et uofficielt fællesskabsprojekt og er ikke godkendt til HACS' standardkatalog.

## Manuel installation (også uden HACS)

Følg trinene i rækkefølge. HACS er ikke nødvendigt.

### 1. Kontrollér MEATER-integrationen

1. Åbn Home Assistant.
2. Gå til **Indstillinger → Enheder og tjenester**.
3. Kontrollér, at **Meater** eller **MEATER Enhanced** er tilføjet. Hvis ikke, følg vejledningen under Før installation.
4. Kontrollér, at MEATER-integrationen har registreret din probe, og at kernetemperaturen er tilgængelig. Tag om nødvendigt proben i brug og forbind den til MEATER Cloud.

### 2. Download dashboardkortet

1. Åbn [meater-dashboard-card.js](https://github.com/TonnyBP/MEATER-Dashboard-Card/blob/v0.1.8/meater-dashboard-card.js).
2. Vælg **Download raw file** (downloadikonet).
3. Kontrollér, at filen hedder præcis `meater-dashboard-card.js`, ikke `meater-dashboard-card.js.txt`.

Filen kan downloades uden en GitHub-konto.

### 3. Kopiér filen til Home Assistant

1. Åbn Home Assistants konfigurationsmappe, eksempelvis via File editor. SMB/Samba er ikke nødvendigt.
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
6. Indtast URL: `/local/meater-dashboard-card.js`.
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

Ved senere opdateringer skal du erstatte JavaScript-filen på samme placering og genindlæse browseren. Hvis en gammel version fortsat vises, kan du ændre ressource-URL'en til eksempelvis `/local/meater-dashboard-card.js?v=0.1.8` med det relevante versionsnummer.

## Konfiguration

Kortet finder automatisk sensorer fra MEATER og MEATER Enhanced ved hjælp af Home Assistants enhedsregister. Omdøbte entiteter understøttes, og sensorer fra forskellige prober blandes ikke. Med én probe er det tilstrækkeligt at tilføje kortet og gemme. Ved flere prober vælges den ønskede probe i konfigurationen.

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

Med MEATER Enhanced skjules gamle temperaturer, og kortet viser forbindelsesstatus, seneste Cloud-probeopdatering og API-svar. Med den indbyggede integration viser kortet HA's datatilgængelighed, ikke en bekræftet live-forbindelse. Cloud kan være forsinket med at registrere en offline probe. Behold MEATER-appens egne alarmer. Automatisk registrering, live-data og skjul af gamle værdier er testet med én fysisk probe. Flere samtidige prober er ikke afprøvet fysisk.

## Udvikling

Ingen eksterne JavaScript-afhængigheder. Kør npm test (Node 20+).

## v0.1.6 – Enhanced
Understøtter både MEATER og MEATER Enhanced. Automatisk valg foretrækker Enhanced, hvis der er én Enhanced-probe. Eksisterende eksplicitte valg bevares; vælg den nye probe i editoren for at migrere et eksisterende kort. Enhanced viser Cloud-tidsstempel, status og seneste API-svar. Forældede data skjules. Den oprindelige integration bruger fortsat HA-tilgængelighed som før.

## v0.1.7
Antal API-forespørgsler fjernet fra dashboardet. Tælleren bevares under diagnostik i MEATER Enhanced. Tidspunkt for seneste API-svar og HTTP-status vises fortsat.

## v0.1.8
Alderen på seneste Cloud-probeopdatering vises i minutter og sekunder. Forbindelses- og API-logikken er uændret.

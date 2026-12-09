# MEATER Dashboard Card v0.1.0

Uofficielt, selvstændigt Lovelace-dashboardkort til Home Assistant, inspireret af MEATER Desktop Widget. Kortet henter ikke selv data fra MEATER Cloud; det viser sensorer fra Home Assistants officielle MEATER-integration. Ingen ekstra konto, API-token eller baggrundsproces.

## Før installation

Tilføj **Meater** under Indstillinger → Enheder og tjenester → Tilføj integration. Følg [den officielle vejledning](https://www.home-assistant.io/integrations/meater/). Bluetooth-modeller kræver en aktiv MEATER-app i nærheden, logget ind på Cloud. Enheder med egen Wi-Fi skal være forbundet til Cloud.

## HACS

I HACS: vælg menuen med tre prikker → Custom repositories, indsæt repositoryets GitHub-adresse, og vælg Dashboard. Download kortet, genindlæs browseren, og tilføj **MEATER Dashboard Card** på dit dashboard.

HACS kræver et offentligt repository. Ved privat repository benyttes manuel installation nedenfor.

## Manuel installation (også uden HACS)

Download meater-dashboard-card.js fra repositoryet. 
Kopiér den til Home Assistants konfigurationsmappe, under www/meater-dashboard-card.js. 
Tilføj ressourcen /local/meater-dashboard-card.js som JavaScript module under Indstillinger → Dashboards → Ressourcer (avanceret tilstand kan være nødvendig). 
Genindlæs browseren.

## Konfiguration

Vælg de relevante sensorer fra **samme MEATER-probe** i kortets editor; kun kernetemperaturen er obligatorisk. Alternativt brug manual YAML-konfiguration (eksempelnavne skal erstattes med dine faktiske entity IDs):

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

Kortet viser om HA har tilgængelige temperaturdata, ikke om selve probens Cloud-data med sikkerhed er friske. Home Assistant bestemmer sensoropdateringerne. Behold MEATER-appens egne alarmer. v0.1.0 er testet med simulerede sensorer; manuel test i en rigtig HA-installation afventer.

## Udvikling

Ingen eksterne JavaScript-afhængigheder. Kør npm test (Node 20+).

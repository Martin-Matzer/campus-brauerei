# campus-brauerei

## Web-App (Client)

Die Web-App im Ordner `campus-brauerei/BrauereiWebApplication` ist der Client für die Lagerverwaltungs-API. Sie besteht aus HTML, CSS und JavaScript (ohne Framework) und ruft die API per `fetch` auf.

| Seite | Funktion | Verwendete Endpunkte |
|---|---|---|
| `index.html` | Dashboard mit Kennzahlen, Lagerbestand und Suche | `GET /api/inventory` |
| `artikel.html` | Artikel anlegen, bearbeiten, löschen | `GET`, `POST /api/inventory`, `GET`/`PUT`/`DELETE /api/inventory/{id}` |
| `lager.html` | Bestand ein- und ausbuchen | `POST /api/inventory/receive-stock/{id}`, `POST /api/inventory/issue-stock/{id}` |

### Starten

1. **API starten** (Profil `http`, läuft auf `http://localhost:5084`):
   ```
   cd campus-brauerei/BrauereiApi
   dotnet run --launch-profile http
   ```
   Swagger UI: `http://localhost:5084/swagger`

2. **Web-App starten** über einen lokalen Webserver, z. B. mit der VS-Code-Erweiterung *Live Server* (Rechtsklick auf `index.html` → „Open with Live Server“). Die Seite muss unter `http://127.0.0.1:5500` oder `http://localhost:5500` laufen.

### Hinweise

- **CORS:** Die API erlaubt Aufrufe nur von `http://127.0.0.1:5500` und `http://localhost:5500` (Policy `WebApp` in `Program.cs`, aktiviert per `[EnableCors("WebApp")]` am `InventoryController`). Wird die Web-App unter einem anderen Port oder direkt als Datei (`file://`) geöffnet, blockiert der Browser die Aufrufe.
- **API-Adresse:** Sie ist in `app.js` als `API_BASE` hinterlegt.
- **Daten:** Die API verwendet eine In-Memory-Datenbank. Nach einem Neustart der API sind alle Artikel gelöscht.
- **Windows blockiert den Start** („Eine Anwendungssteuerungsrichtlinie hat diese Datei blockiert“): Die API mit `dotnet run --launch-profile http -p:UseAppHost=false` starten.

// Adresse zum Profil anpassen (launchSettings.json)
const API_BASE = "http://localhost:5084";

document.addEventListener("DOMContentLoaded", () => {
    showDate();
    setupArticleDialog();
    setupDeleteDialog();
    setupStockDialog();
    setupSearch();

    if (document.getElementById("inventoryTable")) {
        loadArticles();
    }
});

//Datumsanzeige Übersicht
function showDate() {
    const dateElement = document.getElementById("currentDate");
    if (!dateElement) return; 

    dateElement.textContent = new Date()
        .toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })
        .toUpperCase();
}

//Artikel anlegen und bearbeiten (ein Dialog für beides)
let editingId = null; // null = neuer Artikel, sonst die ID des bearbeiteten Artikels

function setupArticleDialog() {
    const dialog = document.getElementById("articleDialog");
    if (!dialog) return; // Seite ohne Dialog -> nichts tun

    const form = document.getElementById("articleForm");
    const errorText = document.getElementById("formError");

    // "+ Artikel hinzufügen" -> leeres Formular
    document.getElementById("btnAddArticle")
        .addEventListener("click", () => {
            editingId = null;
            document.getElementById("articleDialogTitle").textContent = "Neuen Artikel anlegen";
            form.reset();
            errorText.textContent = "";
            dialog.showModal();
        });

    document.getElementById("btnCancel")
        .addEventListener("click", () => dialog.close());

    // Klicks auf "Bearbeiten"/"Löschen" in der Tabelle abfangen.
    // Die Zeilen werden dynamisch erzeugt, deshalb hängt der Listener an der Tabelle selbst
    // (Event Delegation) und nicht an jedem einzelnen Button.
    document.getElementById("inventoryTable")
        .addEventListener("click", (event) => {
            const button = event.target.closest("button[data-action]");
            if (!button) return;

            const id = button.dataset.id;
            if (button.dataset.action === "edit") openEditDialog(id);
            if (button.dataset.action === "delete") openDeleteDialog(id, button.dataset.name);
        });

    // "Bearbeiten" -> Artikel per GET /api/inventory/{id} laden und Formular vorbefüllen
    async function openEditDialog(id) {
        try {
            const response = await fetch(`${API_BASE}/api/inventory/${id}`);
            if (!response.ok) {
                alert(`Artikel konnte nicht geladen werden (Status ${response.status}).`);
                return;
            }
            const article = await response.json();

            editingId = article.id;
            document.getElementById("articleDialogTitle").textContent = "Artikel bearbeiten";
            form.elements.name.value = article.name;
            form.elements.mindestbestand.value = article.mindestbestand;
            form.elements.flaschengroesse.value = article.flaschengroesse;
            errorText.textContent = "";
            dialog.showModal();
        } catch (error) {
            console.error(error);
        }
    }

    // Absenden: POST (neu) oder PUT (bearbeiten)
    form.addEventListener("submit", async (event) => {
        event.preventDefault(); // verhindert, dass der Browser die Seite neu lädt
        errorText.textContent = "";

        const formData = new FormData(form);
        const article = {
            name: formData.get("name"),
            mindestbestand: Number(formData.get("mindestbestand")),
            flaschengroesse: Number(formData.get("flaschengroesse"))
        };

        const isEdit = editingId !== null;
        if (isEdit) {
            article.id = editingId; // die API prüft, dass ID in URL und Body übereinstimmen
        }

        try {
            const response = await fetch(
                isEdit ? `${API_BASE}/api/inventory/${editingId}` : `${API_BASE}/api/inventory`,
                {
                    method: isEdit ? "PUT" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(article)
                }
            );

            if (!response.ok) {
                errorText.textContent = `Speichern fehlgeschlagen (Status ${response.status}).`;
                return;
            }

            form.reset();
            dialog.close();
            loadArticles(); // Tabelle neu laden
        } catch (error) {
            console.error(error);
            errorText.textContent = "API nicht erreichbar.";
        }
    });
}

//Artikel löschen (mit Sicherheitsabfrage)
let deletingId = null;

function openDeleteDialog(id, name) {
    deletingId = id;
    document.getElementById("deleteText").textContent =
        `Soll „${name}“ wirklich gelöscht werden? Das kann nicht rückgängig gemacht werden.`;
    document.getElementById("deleteError").textContent = "";
    document.getElementById("deleteDialog").showModal();
}

function setupDeleteDialog() {
    const dialog = document.getElementById("deleteDialog");
    if (!dialog) return;

    document.getElementById("btnDeleteCancel")
        .addEventListener("click", () => dialog.close());

    document.getElementById("btnDeleteConfirm")
        .addEventListener("click", async () => {
            try {
                const response = await fetch(`${API_BASE}/api/inventory/${deletingId}`, {
                    method: "DELETE"
                });

                if (!response.ok) {
                    document.getElementById("deleteError").textContent =
                        `Löschen fehlgeschlagen (Status ${response.status}).`;
                    return;
                }

                dialog.close();
                loadArticles();
            } catch (error) {
                console.error(error);
                document.getElementById("deleteError").textContent = "API nicht erreichbar.";
            }
        });
}

//Bestand ein- und ausbuchen (ein Dialog für beide Aktionen)
const STOCK_MODES = {
    receive: { title: "Bestand einbuchen", button: "Einbuchen", endpoint: "receive-stock" },
    issue:   { title: "Bestand ausbuchen", button: "Ausbuchen", endpoint: "issue-stock" }
};

function setupStockDialog() {
    const dialog = document.getElementById("stockDialog");
    if (!dialog) return; // Seite ohne Dialog -> nichts tun

    const form = document.getElementById("stockForm");
    const select = document.getElementById("stockArticleSelect");
    const errorText = document.getElementById("stockError");
    let currentMode = STOCK_MODES.receive; // merkt sich, welcher Button geklickt wurde

    // Öffnet den Dialog im gewünschten Modus
    async function openDialog(mode) {
        currentMode = mode;
        document.getElementById("stockDialogTitle").textContent = mode.title;
        document.getElementById("btnStockSubmit").textContent = mode.button;
        errorText.textContent = "";
        form.reset();

        await fillArticleSelect(select);
        dialog.showModal();
    }

    document.getElementById("btnReceiveStock")
        .addEventListener("click", () => openDialog(STOCK_MODES.receive));
    document.getElementById("btnIssueStock")
        .addEventListener("click", () => openDialog(STOCK_MODES.issue));
    document.getElementById("btnStockCancel")
        .addEventListener("click", () => dialog.close());

    // Absenden: Endpunkt hängt vom aktuellen Modus ab
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        errorText.textContent = "";

        const formData = new FormData(form);
        const articleId = formData.get("articleId");
        const amount = Number(formData.get("amount"));

        try {
            const response = await fetch(`${API_BASE}/api/inventory/${currentMode.endpoint}/${articleId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(amount) // Body ist nur die Zahl, z. B. 100
            });

            if (!response.ok) {
                // Die API schickt bei 400/409 einen erklärenden Text mit
                const message = await response.text();
                errorText.textContent = message || `${currentMode.button} fehlgeschlagen (Status ${response.status}).`;
                return;
            }

            form.reset();
            dialog.close();
            loadArticles(); // Tabelle mit neuem Bestand neu laden
        } catch (error) {
            console.error(error);
            errorText.textContent = "API nicht erreichbar.";
        }
    });
}

// Füllt ein <select> mit allen Artikeln aus der API
async function fillArticleSelect(select) {
    const response = await fetch(`${API_BASE}/api/inventory`);
    const articles = await response.json();

    select.innerHTML =
        `<option value="">Bitte wählen …</option>` +
        articles.map(a =>
            `<option value="${a.id}">${a.name} (${a.flaschengroesse} l)</option>`
        ).join("");
}

//Artikel laden und in der Tabelle anzeigen
let allArticles = []; // zuletzt von der API geladene Artikel (Basis für die Suche)

async function loadArticles() {
    const table = document.getElementById("inventoryTable");

    try {
        const response = await fetch(`${API_BASE}/api/inventory`);

        if (!response.ok) {
            throw new Error(`API antwortet mit Status ${response.status}`);
        }

        allArticles = await response.json();

        updateStats(allArticles); // Kennzahlen immer über ALLE Artikel, nicht nur die gefilterten
        renderTable();
    } catch (error) {
        console.error(error);
        table.innerHTML = `<p style="padding: 30px 40px">Artikel konnten nicht geladen werden. Läuft die API?</p>`;
    }
}

// Zeichnet die Tabelle neu – berücksichtigt dabei den Suchbegriff
function renderTable() {
    const table = document.getElementById("inventoryTable");

    // Welche Spalten die Seite hat, steht im data-view-Attribut der Tabelle
    // (kein Attribut = Dashboard)
    const view = table.dataset.view || "dashboard";
    const rowBuilders = {
        dashboard: createDashboardRow,
        stock: createStockRow,
        articles: createArticleRow
    };
    const createRow = rowBuilders[view];

    // Suchbegriff lesen (gibt es nur im Dashboard), klein schreiben, Leerzeichen entfernen
    const searchInput = document.getElementById("searchInput");
    const term = searchInput ? searchInput.value.trim().toLowerCase() : "";

    // Nur Artikel behalten, deren Name den Suchbegriff enthält
    const visible = allArticles.filter(a => a.name.toLowerCase().includes(term));

    table.innerHTML = visible.length > 0
        ? visible.map(createRow).join("")
        : `<p style="padding: 30px 40px">Keine Artikel gefunden.</p>`;

    const count = document.getElementById("articleCount");
    if (count) {
        count.textContent = term
            ? `${visible.length} von ${allArticles.length} Artikeln werden angezeigt`
            : `${allArticles.length} Artikel werden angezeigt`;
    }
}

//Suche: bei jeder Eingabe die Tabelle neu filtern (ohne neuen API-Aufruf)
function setupSearch() {
    const searchInput = document.getElementById("searchInput");
    if (!searchInput) return; // nur im Dashboard vorhanden

    searchInput.addEventListener("input", renderTable);
}

//Kennzahlen für die Karten im Dashboard berechnen
function updateStats(articles) {
    const total = document.getElementById("statTotalArticles");
    if (!total) return; // nur im Dashboard vorhanden

    // Summe aller Lagerbestände = Flaschen auf Lager
    const bottles = articles.reduce((sum, a) => sum + a.lagerbestand, 0);

    // Artikel, deren Bestand unter dem Mindestbestand liegt
    const lowStock = articles.filter(isLow).length;

    total.textContent = articles.length;
    document.getElementById("statBottles").textContent = bottles.toLocaleString("de-DE");
    document.getElementById("statLowStock").textContent = lowStock;
}

// --- Hilfsfunktionen für die Zeilen ---

function isLow(a) {
    return a.lagerbestand < a.mindestbestand;
}

function productCell(a) {
    return `
        <div class="product">
            <div class="product-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bottle-wine preview-icon"><path d="M10 3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2a6 6 0 0 0 1.2 3.6l.6.8A6 6 0 0 1 17 13v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8a6 6 0 0 1 1.2-3.6l.6-.8A6 6 0 0 0 10 5z"/>
            <path d="M17 13h-4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h4"/></svg>
            </div>
            <div>
                <h3>${a.name}</h3>
                <p>${a.flaschengroesse} l · Nr. ${a.id}</p>
            </div>
        </div>`;
}

function stockCell(a) {
    // Balken: voll (100 %) ab dem doppelten Mindestbestand
    const target = Math.max(a.mindestbestand * 2, 1);
    const percent = Math.min(100, Math.round(a.lagerbestand / target * 100));

    return `
        <div>
            <strong>${a.lagerbestand}</strong>
            <div class="progress">
                <div class="progress-fill ${isLow(a) ? "warning" : ""}" style="width: ${percent}%"></div>
            </div>
        </div>`;
}

function statusCell(a) {
    return `
        <div class="status ${isLow(a) ? "low" : "good"}">
            <span>${isLow(a) ? "Nachbestellen" : "Auf Lager"}</span>
        </div>`;
}

// Dashboard (index.html): ARTIKEL | BESTAND | STATUS
function createDashboardRow(a) {
    return `
        <div class="table-row">
            ${productCell(a)}
            ${stockCell(a)}
            ${statusCell(a)}
        </div>`;
}

// Bestandsübersicht (lager.html): ARTIKEL | BESTAND | MINDESTBESTAND | STATUS
function createStockRow(a) {
    return `
        <div class="table-row">
            ${productCell(a)}
            <div>${a.lagerbestand}</div>
            <div>${a.mindestbestand}</div>
            ${statusCell(a)}
        </div>`;
}

// Artikelübersicht (artikel.html): NAME | ID | LAGERBESTAND | MINDESTBESTAND | FLASCHENGRÖSSE | AKTIONEN
function createArticleRow(a) {
    return `
        <div class="table-row">
            <div><strong>${a.name}</strong></div>
            <div>${a.id}</div>
            <div>${a.lagerbestand}</div>
            <div>${a.mindestbestand}</div>
            <div>${a.flaschengroesse} l</div>
            <div class="row-actions">
                <button class="btn-icon" data-action="edit" data-id="${a.id}"
                        title="Bearbeiten" aria-label="Bearbeiten">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>
                        <path d="m15 5 4 4"/>
                    </svg>
                </button>
                <button class="btn-icon btn-icon-danger" data-action="delete" data-id="${a.id}" data-name="${a.name}"
                        title="Löschen" aria-label="Löschen">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18"/>
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                        <line x1="10" x2="10" y1="11" y2="17"/>
                        <line x1="14" x2="14" y1="11" y2="17"/>
                    </svg>
                </button>
            </div>
        </div>`;
}

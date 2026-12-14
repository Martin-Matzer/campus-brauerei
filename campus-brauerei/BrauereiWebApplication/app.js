// Adresse zum Profil anpassen (launchSettings.json)
const API_BASE = "http://localhost:5084";

document.addEventListener("DOMContentLoaded", () => {
    showDate();
    setupAddArticleDialog();
    setupStockDialog();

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

//Artikel hinzufügen
function setupAddArticleDialog() {
    const dialog = document.getElementById("addArticleDialog");
    if (!dialog) return; // Seite ohne Dialog -> nichts tun

    const form = document.getElementById("addArticleForm");
    const errorText = document.getElementById("formError");

    // Öffnen und Schließen
    document.getElementById("btnAddArticle")
        .addEventListener("click", () => dialog.showModal());
    document.getElementById("btnCancel")
        .addEventListener("click", () => dialog.close());

    // Absenden
    form.addEventListener("submit", async (event) => {
        event.preventDefault(); // verhindert, dass der Browser die Seite neu lädt
        errorText.textContent = "";

        // Felder über ihr name-Attribut auslesen; Zahlen umwandeln
        const formData = new FormData(form);
        const newArticle = {
            name: formData.get("name"),
            mindestbestand: Number(formData.get("mindestbestand")),
            flaschengroesse: Number(formData.get("flaschengroesse"))
        };

        try {
            const response = await fetch(`${API_BASE}/api/inventory`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newArticle)
            });

            if (!response.ok) {
                errorText.textContent = `Speichern fehlgeschlagen (Status ${response.status}).`;
                return;
            }

            form.reset();
            dialog.close();
            loadArticles(); // Tabelle neu laden, damit der neue Artikel erscheint
        } catch (error) {
            console.error(error); // genaue Ursache in der Konsole (F12)
            errorText.textContent = "API nicht erreichbar.";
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
async function loadArticles() {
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

    try {
        const response = await fetch(`${API_BASE}/api/inventory`);

        if (!response.ok) {
            throw new Error(`API antwortet mit Status ${response.status}`);
        }

        const articles = await response.json();

        table.innerHTML = articles.map(createRow).join("");
        updateStats(articles); // Kennzahlen-Karten im Dashboard aktualisieren

        const count = document.getElementById("articleCount");
        if (count) {
            count.textContent = `${articles.length} Artikel werden angezeigt`;
        }
    } catch (error) {
        console.error(error);
        table.innerHTML = `<p style="padding: 30px 40px">Artikel konnten nicht geladen werden. Läuft die API?</p>`;
    }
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
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bottle-wine preview-icon">
            <path d="M10 3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2a6 6 0 0 0 1.2 3.6l.6.8A6 6 0 0 1 17 13v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8a6 6 0 0 1 1.2-3.6l.6-.8A6 6 0 0 0 10 5z"/><path d="M17 13h-4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h4"/></svg>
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

// Artikelübersicht (artikel.html): NAME | ID | LAGERBESTAND | MINDESTBESTAND | FLASCHENGRÖSSE
function createArticleRow(a) {
    return `
        <div class="table-row">
            <div><strong>${a.name}</strong></div>
            <div>${a.id}</div>
            <div>${a.lagerbestand}</div>
            <div>${a.mindestbestand}</div>
            <div>${a.flaschengroesse} l</div>
        </div>`;
}

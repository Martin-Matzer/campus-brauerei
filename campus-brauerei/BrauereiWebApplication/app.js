// Adresse zum Profil anpassen (launchSettings.json)
const API_BASE = "http://localhost:5084";

document.addEventListener("DOMContentLoaded", () => {
    showDate();
    setupAddArticleDialog();

    if (document.getElementById("inventoryTable")) {
        loadItems();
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
        } catch {
            errorText.textContent = "API nicht erreichbar.";
        }
    });
}

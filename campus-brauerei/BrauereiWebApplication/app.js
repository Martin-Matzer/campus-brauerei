document.addEventListener("DOMContentLoaded", () => {
    const dateElement = document.getElementById("currentDate");

    const heute = new Date();

    dateElement.textContent =
        heute.toLocaleDateString("de-DE", {
            weekday: "long",
            day: "numeric",
            month: "long"
        }).toUpperCase();
});
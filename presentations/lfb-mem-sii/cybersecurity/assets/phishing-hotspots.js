const HOTSPOTS = [
  {
  x: 26,
  y: 3,
  title: "Betreff und Dringlichkeit",
  description: "Phishing-Mails nutzen oft ein plausibles Problem, eine Drohung oder eine knappe Frist, um Zeitdruck zu erzeugen. Wer unter Druck handelt, prüft Absender, Links und Inhalt häufig weniger genau."
},
{
  x: 24,
  y: 11,
  title: "Absender prüfen",
  description: "Der sichtbare Absendername kann frei gewählt oder gefälscht werden. Entscheidend ist die tatsächliche E-Mail-Adresse und besonders die Domain hinter dem @. Hier passt die Domain nicht zu Spotify."
},
{
  x: 25,
  y: 24,
  title: "Professionelles Design",
  description: "Logos, Farben und ganze E-Mail-Vorlagen können sehr einfach kopiert werden. Eine Nachricht ist deshalb nicht automatisch echt, nur weil sie professionell aussieht."
},
{
  x: 25,
  y: 35,
  title: "Anrede und Kontext",
  description: "Eine fehlende oder unpersönliche Anrede kann ein Warnsignal sein, ist aber kein Beweis für Phishing. Wichtiger ist auch der Kontext: Erwartest du diese Nachricht überhaupt und passt sie zu deinem Konto oder zu einer Aktion, die du selbst ausgelöst hast?"
},
{
  x: 25,
  y: 53,
  title: "Problem mit der Zahlung",
  description: "Phishing nutzt häufig Themen wie gesperrte Konten, fehlgeschlagene Zahlungen, Rückerstattungen oder Sicherheitsprobleme. Solche Inhalte erzeugen Dringlichkeit und sollen dazu bringen, schnell zu handeln."
},
{
  x: 25,
  y: 74,
  title: "Links und Buttons prüfen",
  description: "Die sichtbare Beschriftung eines Buttons sagt nichts darüber aus, wohin der Link wirklich führt. Vor dem Anklicken sollte die tatsächliche Zieladresse geprüft werden. Bei Unsicherheit die Webseite oder App selbst öffnen, statt den Link aus der Mail zu verwenden."
},
{
  x: 25,
  y: 91,
  title: "Echte Angaben im Footer",
  description: "Firmenname, Adresse, Impressum oder andere korrekte Angaben beweisen nicht, dass die Nachricht echt ist. Angreifer können solche Informationen problemlos von einer echten Webseite oder Mail kopieren."
}
];

document.querySelectorAll("[data-hotspots]").forEach(component => {
  const info = component.querySelector(".phishing-hotspot-info");
  const number = info?.querySelector(".phishing-hotspot-number");
  const title = info?.querySelector("strong");
  const description = info?.querySelector("p");
  const image = component.querySelector(".phishing-hotspot-image");
  const printList = component.parentElement?.querySelector(".phishing-hotspot-print");

  if (!info || !number || !title || !description || !image) return;

  const buttons = HOTSPOTS.map((hotspot, index) => {
    const button = document.createElement("button");
    button.className = "phishing-hotspot";
    button.type = "button";
    button.textContent = String(index + 1);
    button.style.setProperty("--x", `${hotspot.x}%`);
    button.style.setProperty("--y", `${hotspot.y}%`);
    button.dataset.title = hotspot.title;
    button.dataset.description = hotspot.description;
    button.setAttribute("aria-label", `Hotspot ${index + 1}: ${hotspot.title}`);
    button.setAttribute("aria-controls", info.id);
    image.append(button);
    return button;
  });

  if (printList) {
    for (const hotspot of HOTSPOTS) {
      const item = document.createElement("li");
      const heading = document.createElement("strong");
      heading.textContent = `${hotspot.title}: `;
      item.append(heading, hotspot.description);
      printList.append(item);
    }
  }

  for (const button of buttons) {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("keydown", event => {
      if (["Enter", " "].includes(event.key)) event.stopPropagation();
    });
    button.addEventListener("click", event => {
      event.stopPropagation();
      for (const candidate of buttons) candidate.setAttribute("aria-pressed", String(candidate === button));
      number.textContent = button.textContent.trim();
      title.textContent = button.dataset.title || "Hotspot";
      description.textContent = button.dataset.description || "";
    });
  }
});

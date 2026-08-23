const elements = Object.fromEntries([...document.querySelectorAll("[id]")].map(element => [element.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), element]));
let presentations = [];
let statuses = [];
let selected = null;
let viewerUrl = null;
let reconnectTimer;

async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { "Content-Type": "application/json", ...(options.headers || {}) } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Aktion fehlgeschlagen.");
  return body;
}

function label(item) { return `${item.learningField} – ${item.title}`; }

async function loadPresentations(keepId = elements.presentation.value) {
  const data = await api("/api/presentations");
  presentations = data.presentations; statuses = data.statuses;
  elements.presentation.innerHTML = presentations.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(label(item))}</option>`).join("");
  elements.status.innerHTML = statuses.map(status => `<option value="${status}">${statusLabel(status)}</option>`).join("");
  elements.createStatus.innerHTML = statuses.map(status => `<option value="${status}">${statusLabel(status)}</option>`).join("");
  if (presentations.some(item => item.id === keepId)) elements.presentation.value = keepId;
  selectPresentation();
}

function statusLabel(status) { return ({ draft:"Entwurf (draft)", review:"Zur Kontrolle (review)", published:"Veröffentlicht (published)", archived:"Archiviert (archived)" })[status] || status; }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]); }

function selectPresentation() {
  selected = presentations.find(item => item.id === elements.presentation.value) || presentations[0] || null;
  if (!selected) return;
  elements.presentation.value = selected.id; elements.status.value = selected.status;
  elements.meta.textContent = selected.path;
  elements.htmlState.textContent = selected.files.html ? "· vorhanden" : "· fehlt";
  elements.htmlState.className = selected.files.html ? "available" : "missing";
  elements.moodleState.textContent = selected.files.moodle ? "· vorhanden" : "· fehlt";
  elements.moodleState.className = selected.files.moodle ? "available" : "missing";
  elements.shortcutHtml.disabled = !selected.files.html; elements.shortcutMoodle.disabled = !selected.files.moodle;
  elements.shortcutHtml.checked = selected.files.html; elements.shortcutMoodle.checked = selected.files.moodle;
  elements.createShortcuts.disabled = !selected.files.html && !selected.files.moodle;
  elements.shortcutName.textContent = `HTML-Verknüpfung: ${label(selected).replace(" – ", " - ")}.lnk`;
  localStorage.setItem("presentation-manager.selection", selected.id);
}

function appendOutput(message, technical = true) {
  const line = document.createElement("span");
  if (technical) line.className = "technical";
  line.textContent = `${message}\n`; elements.output.append(line); elements.output.scrollTop = elements.output.scrollHeight;
}

function setSummary(message, kind = "") { elements.summary.textContent = message; elements.summary.className = `summary ${kind}`; }

function simplify(event) {
  const text = event.line;
  if (/Gültig \(statisch und visuell\)/i.test(text)) return ["Die Präsentation ist gültig.", "success"];
  if (/Gebaut:/i.test(text)) return ["Der HTML-Build wurde erfolgreich erstellt.", "success"];
  if (/Moodle-ZIP:/i.test(text)) return ["Das Moodle-ZIP wurde erfolgreich erstellt.", "success"];
  if (/FEHLER|fehlgeschlagen/i.test(text)) return ["Die Aktion ist fehlgeschlagen. Technische Details anzeigen, um die Ursache zu sehen.", "error"];
  if (/WARNUNG/i.test(text)) return ["Die Aktion meldet eine Warnung. Bitte die Details prüfen.", ""];
  if (/Neu gebaut/i.test(text)) return ["Die Dev-Vorschau wurde aktualisiert.", "success"];
  return null;
}

function connect() {
  const socket = new WebSocket(`ws://${location.host}`);
  socket.addEventListener("open", () => { elements.connection.textContent = "Verbunden"; elements.connection.classList.add("online"); clearTimeout(reconnectTimer); });
  socket.addEventListener("close", () => { elements.connection.textContent = "Verbindung unterbrochen"; elements.connection.classList.remove("online"); reconnectTimer = setTimeout(connect, 1000); });
  socket.addEventListener("message", async ({ data }) => {
    const event = JSON.parse(data);
    if (event.type === "output" && event.id === selected?.id) { appendOutput(event.line); const simple = simplify(event); if (simple) setSummary(...simple); }
    if (event.type === "state" && event.id === selected?.id) {
      const button = document.querySelector(`[data-action="${event.action}"]`);
      button?.classList.remove("running", "success", "failed"); button?.classList.add(event.state);
      document.querySelectorAll("[data-action]").forEach(actionButton => { actionButton.disabled = event.state === "running"; });
      if (event.viewerUrl) { viewerUrl = event.viewerUrl; elements.openViewer.hidden = false; elements.stopDev.hidden = false; setSummary("Dev-Viewer ist bereit. Über den Link kannst du ihn öffnen.", "success"); }
      if (event.action === "dev" && event.state !== "running") { viewerUrl = null; elements.openViewer.hidden = true; elements.stopDev.hidden = true; }
      if (event.state === "failed") setSummary(`${actionLabel(event.action)} ist fehlgeschlagen.`, "error");
      if (event.state === "success" && event.action !== "dev") setSummary(`${actionLabel(event.action)} erfolgreich abgeschlossen.`, "success");
    }
    if (event.type === "refresh") await loadPresentations();
  });
}

function actionLabel(action) { return ({validate:"Validierung",dev:"Dev-Viewer",build:"Build",moodle:"Moodle-Export"})[action] || action; }

elements.presentation.addEventListener("change", selectPresentation);
elements.refresh.addEventListener("click", () => loadPresentations());
elements.createPresentation.addEventListener("click", () => {
  elements.createError.hidden = true;
  elements.createDialog.showModal();
  elements.createLearningField.focus();
});
function closeCreateDialog() {
  if (!elements.submitCreate.disabled) elements.createDialog.close();
}
elements.closeCreateDialog.addEventListener("click", closeCreateDialog);
elements.cancelCreate.addEventListener("click", closeCreateDialog);
elements.createDialog.addEventListener("click", event => {
  if (event.target === elements.createDialog) closeCreateDialog();
});
elements.createForm.addEventListener("submit", async event => {
  event.preventDefault();
  elements.createError.hidden = true;
  elements.submitCreate.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(elements.createForm));
    const result = await api("/api/presentations", { method:"POST", body:JSON.stringify(values) });
    elements.createDialog.close();
    elements.createForm.reset();
    await loadPresentations(result.presentation.id);
    setSummary(`„${result.presentation.title}“ wurde erstellt und ausgewählt.`, "success");
  } catch (error) {
    elements.createError.textContent = error.message;
    elements.createError.hidden = false;
  } finally {
    elements.submitCreate.disabled = false;
  }
});
elements.saveStatus.addEventListener("click", async () => {
  try { const result = await api("/api/status", { method:"PUT", body:JSON.stringify({ id:selected.id, status:elements.status.value }) }); selected = result.presentation; await loadPresentations(selected.id); setSummary(`Status wurde auf „${statusLabel(selected.status)}“ gesetzt.`, "success"); }
  catch (error) { setSummary(error.message, "error"); }
});
document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", async () => {
  try { setSummary(`${actionLabel(button.dataset.action)} läuft …`); appendOutput(`▶ ${actionLabel(button.dataset.action)} gestartet`, false); await api("/api/actions", { method:"POST", body:JSON.stringify({ id:selected.id, action:button.dataset.action }) }); }
  catch (error) { setSummary(error.message, "error"); }
}));
elements.openViewer.addEventListener("click", () => viewerUrl && window.open(viewerUrl, "_blank", "noopener"));
elements.stopDev.addEventListener("click", async () => { try { await api("/api/actions", { method:"DELETE", body:JSON.stringify({ id:selected.id, action:"dev" }) }); } catch(error) { setSummary(error.message,"error"); } });
elements.openEditor.addEventListener("click", async () => { try { const result = await api("/api/editor", { method:"POST", body:JSON.stringify({ id:selected.id }) }); window.open(result.url, "_blank", "noopener"); } catch(error) { setSummary(error.message,"error"); } });
elements.createShortcuts.addEventListener("click", async () => { try { setSummary("Ordnerauswahl wurde geöffnet …"); const result = await api("/api/shortcuts", { method:"POST", body:JSON.stringify({ id:selected.id, html:elements.shortcutHtml.checked, moodle:elements.shortcutMoodle.checked }) }); setSummary(result.message,"success"); } catch(error) { setSummary(error.message,"error"); } });
elements.details.addEventListener("change", () => elements.output.classList.toggle("show-details", elements.details.checked));
elements.clear.addEventListener("click", () => { elements.output.textContent=""; setSummary("Ausgabe wurde geleert.","empty"); });

try { await loadPresentations(localStorage.getItem("presentation-manager.selection")); connect(); } catch(error) { setSummary(error.message,"error"); }

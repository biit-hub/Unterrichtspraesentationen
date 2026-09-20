(() => {
  const root = document.querySelector("[data-process-collection]");
  if (!root) return;

  const key = "onboarding_process_collection_v1";

  const state = JSON.parse(localStorage.getItem(key) || "{}");
  state.tasks ??= [];
  state.people ??= [];
  state.handover ??= [];

  const labels = {
    tasks: "Tätigkeiten",
    people: "Beteiligte",
    handover: "Übergaben / Informationen"
  };

  function save() {
    localStorage.setItem(key, JSON.stringify(state));
  }

  function render() {
    for (const category of Object.keys(labels)) {
      const list = root.querySelector(`[data-list="${category}"]`);
      list.innerHTML = "";

      state[category].forEach((text, index) => {
        const li = document.createElement("li");
        li.textContent = text;
        li.title = "Doppelklick zum Löschen";
        li.addEventListener("dblclick", () => {
          state[category].splice(index, 1);
          save();
          render();
        });
        list.appendChild(li);
      });
    }
  }

  function add(category) {
    const input = root.querySelector(`[data-input="${category}"]`);
    const text = input.value.trim();
    if (!text) return;

    state[category].push(text);
    input.value = "";
    save();
    render();
  }

  root.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => add(button.dataset.add));
  });

  root.querySelectorAll("input[data-input]").forEach(input => {
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        add(input.dataset.input);
      }
    });
  });

  root.querySelector("[data-clear]").addEventListener("click", () => {
    if (!confirm("Sammlung wirklich löschen?")) return;
    state.tasks = [];
    state.people = [];
    state.handover = [];
    save();
    render();
  });

  root.querySelector("[data-export-csv]").addEventListener("click", () => {
    const rows = [["Kategorie", "Eintrag"]];

    for (const category of Object.keys(labels)) {
      state[category].forEach(text => rows.push([labels[category], text]));
    }

    const csv = rows
      .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "sammlung_onboarding_prozess.csv";
    a.click();

    URL.revokeObjectURL(url);
  });

  root.querySelector("[data-export-md]").addEventListener("click", async () => {
    const md = Object.keys(labels)
      .map(category => {
        const entries = state[category].map(x => `- ${x}`).join("\n") || "-";
        return `## ${labels[category]}\n\n${entries}`;
      })
      .join("\n\n");

    await navigator.clipboard.writeText(md);
    alert("Sammlung wurde als Markdown in die Zwischenablage kopiert.");
  });

  render();
})();
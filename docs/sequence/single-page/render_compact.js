const fs = require("fs");
const path = require("path");

const C = {
  blue: "#2563EB",
  line: "#374151",
  muted: "#64748B",
  violet: "#7C3AED",
  red: "#DC2626",
  text: "#111827",
  note: "#FEF3C7",
  noteBorder: "#D97706",
};

const msg = (from, to, label, options = {}) => ({
  type: "message",
  from,
  to,
  label,
  ...options,
});
const note = (label) => ({ type: "note", label });
const loop = (label, items) => ({ type: "group", kind: "loop", label, items });
const alt = (branches) => ({ type: "group", kind: "alt", branches });

const scenarios = [
  {
    file: "01-dodanie-media-pelny-przebieg",
    participants: ["Użytkownik", "Aplikacja", "Dane lokalne", "SyncService", "API", "Dane serwera"],
    sections: [
      {
        label: "Zapis lokalny",
        color: "#EFF6FF",
        items: [
          msg(0, 1, "Dodanie pliku"),
          msg(1, 2, "saveLocalFile() i zapis Media"),
          msg(1, 2, "queueEntityChange(CREATE)"),
          msg(2, 1, "Operacja zakończona", { dashed: true }),
        ],
      },
      {
        label: "PUSH metadanych i plików",
        color: "#F5F3FF",
        items: [
          msg(3, 2, "getPendingChanges()"),
          msg(2, 3, "Paczka (maks. 20 zmian)", { dashed: true }),
          msg(3, 4, "POST /sync/initiate/{userId}"),
          msg(4, 5, "Resolvery, sync_changes i COMMIT"),
          msg(5, 4, "Zatwierdzono", { dashed: true }),
          msg(4, 3, "200 OK", { dashed: true }),
          loop("Media CREATE/UPDATE, gdy hasLaterEntityChange() = false", [
            msg(3, 2, "getFullFile(filepath)"),
            msg(2, 3, "Blob pliku", { dashed: true }),
            msg(3, 4, "POST /sync/media/file/"),
            msg(4, 5, "Walidacja i zapis\n{userId}/{path}"),
            msg(5, 4, "Plik zapisany", { dashed: true }),
            msg(4, 3, "200 OK", { dashed: true }),
          ]),
          note("Dopiero po powodzeniu całej paczki"),
          loop("Każdy wpis wysłanej paczki", [
            msg(3, 2, "removeFromQueue(id)"),
          ]),
        ],
      },
      {
        label: "Uzgodnienie stanu",
        color: "#F0FDF4",
        items: [
          msg(3, 2, "getPendingChanges()"),
          msg(2, 3, "Pozostałe zmiany", { dashed: true }),
          alt([
            {
              label: "Kolejka zawiera zmiany",
              items: [msg(3, 3, "Zakończenie bieżącego cyklu")],
            },
            {
              label: "Kolejka jest pusta",
              items: [
                msg(3, 4, "GET /sync/state/{userId}\n?device_id=..."),
                msg(4, 5, "Aktualizacja lastSeen\ni pobranie stanu"),
                msg(5, 4, "Encje i tombstones", { dashed: true }),
                msg(4, 3, "SyncState", { dashed: true }),
                msg(3, 2, "applySyncState()"),
                msg(2, 3, "Stan zaktualizowany", { dashed: true }),
              ],
            },
          ]),
        ],
      },
    ],
  },
  {
    file: "02-drugie-urzadzenie-pelny-przebieg",
    participants: ["Użytkownik", "Aplikacja", "Dane lokalne", "SyncService", "API", "Dane serwera"],
    sections: [
      {
        label: "Logowanie i rejestracja urządzenia",
        color: "#EFF6FF",
        items: [
          msg(0, 1, "Logowanie"),
          msg(1, 4, "POST /user/login"),
          msg(4, 5, "Weryfikacja danych"),
          msg(5, 4, "Dane użytkownika", { dashed: true }),
          msg(4, 1, "Dane użytkownika", { dashed: true }),
          msg(1, 2, "Zapis użytkownika"),
          loop("Pierwsze uruchomienie", [
            msg(0, 1, "Nazwa urządzenia"),
            msg(1, 2, "Zapis Device i\nqueueEntityChange(CREATE)"),
          ]),
        ],
      },
      {
        label: "Wysłanie rejestracji i pobranie stanu",
        color: "#F5F3FF",
        items: [
          msg(3, 2, "getPendingChanges()"),
          msg(2, 3, "Paczka zmian", { dashed: true }),
          loop("Paczka zawiera CREATE Device", [
            msg(3, 4, "POST /sync/initiate/{userId}"),
            msg(4, 5, "Rejestracja Device,\nsync_changes i COMMIT"),
            msg(5, 3, "Zatwierdzono - 200 OK", { dashed: true }),
            msg(3, 2, "removeFromQueue(id)"),
          ]),
          msg(3, 2, "getPendingChanges()"),
          msg(2, 3, "Kolejka pusta", { dashed: true }),
          msg(3, 4, "GET /sync/state/{userId}\n?device_id=..."),
          msg(4, 5, "Aktualizacja lastSeen\ni pobranie stanu"),
          msg(5, 3, "SyncState: encje i tombstones", { dashed: true }),
          msg(3, 2, "Upsert i obsługa deletedAt"),
        ],
      },
      {
        label: "Pobranie plików przez applyFileSync()",
        color: "#F0FDF4",
        items: [
          loop("Aktywna biblioteka z iconUrl", [
            msg(3, 5, "GET /media_storage/\n{userId}/{iconUrl}"),
            msg(5, 3, "Plik ikony", { dashed: true }),
            msg(3, 2, "saveLocalFile(icon, iconUrl)"),
          ]),
          loop("Każde aktywne Media", [
            msg(3, 2, "fileExistsLocally(filepath)"),
            msg(2, 3, "Wynik sprawdzenia", { dashed: true }),
            alt([
              {
                label: "Brak pliku lokalnego",
                items: [
                  msg(3, 5, "GET /media_storage/\n{userId}/{filepath}"),
                  msg(5, 3, "Plik Media", { dashed: true }),
                  msg(3, 2, "saveLocalFile(file, filepath)"),
                ],
              },
              { label: "Plik istnieje - bez pobierania", items: [] },
            ]),
          ]),
        ],
      },
    ],
  },
  {
    file: "03-offline-i-ponowienie-pelny-przebieg",
    participants: ["SyncService", "Dane lokalne", "API", "Dane serwera"],
    sections: [
      {
        label: "Próba synchronizacji",
        color: "#F5F3FF",
        items: [
          msg(0, 1, "getPendingChanges()"),
          msg(1, 0, "Paczka (maks. 20 zmian)", { dashed: true }),
          alt([
            {
              label: "Brak połączenia lub błąd metadanych",
              items: [
                msg(0, 2, "POST /sync/initiate/{userId}", { error: true }),
                msg(2, 0, "Błąd sieciowy lub HTTP", { error: true, dashed: true }),
                note("Paczka pozostaje w kolejce"),
              ],
            },
            {
              label: "Metadane przyjęte",
              items: [
                msg(0, 2, "POST /sync/initiate/{userId}"),
                msg(2, 3, "Resolvery, sync_changes i COMMIT"),
                msg(3, 2, "Zatwierdzono", { dashed: true }),
                msg(2, 0, "200 OK", { dashed: true }),
                loop("Najnowsza zmiana Media", [
                  msg(0, 0, "hasLaterEntityChange()"),
                  msg(0, 1, "getFullFile(filepath)"),
                  msg(1, 0, "Blob pliku", { dashed: true }),
                  alt([
                    {
                      label: "Plik wysłany poprawnie",
                      items: [
                        msg(0, 2, "POST /sync/media/file/"),
                        msg(2, 3, "Walidacja i zapis pliku"),
                        msg(3, 2, "Plik zapisany", { dashed: true }),
                        msg(2, 0, "200 OK", { dashed: true }),
                      ],
                    },
                    {
                      label: "Brak pliku lub błąd wysyłania",
                      items: [
                        msg(0, 2, "POST pliku", { error: true }),
                        msg(2, 0, "Błąd", { error: true, dashed: true }),
                        note("Cykl przerwany, paczka pozostaje"),
                      ],
                    },
                  ]),
                ]),
                loop("Dopiero gdy wszystkie pliki wysłano", [
                  msg(0, 1, "removeFromQueue(id)\ndla każdego wpisu"),
                ]),
              ],
            },
          ]),
        ],
      },
      {
        label: "Kolejny cykl synchronizacji",
        color: "#F0FDF4",
        items: [
          msg(0, 1, "getPendingChanges()"),
          msg(1, 0, "Niewysłane wpisy", { dashed: true }),
          msg(0, 2, "Ponowienie POST\n/sync/initiate/{userId}"),
          msg(2, 3, "Duplikaty pominięte,\nnowe zmiany przetworzone"),
          msg(3, 0, "200 OK", { dashed: true }),
        ],
      },
    ],
  },
];

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function lines(value) {
  return String(value).split("\n");
}

function textBlock(x, y, value, options = {}) {
  const rows = lines(value);
  const anchor = options.anchor || "middle";
  const weight = options.weight || 400;
  const size = options.size || 14;
  const fill = options.fill || C.text;
  const lineHeight = options.lineHeight || 14;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${rows
    .map((row, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${esc(row)}</tspan>`)
    .join("")}</text>`;
}

function messageHeight(item) {
  return 25 + (lines(item.label).length - 1) * 13;
}

function itemHeight(item) {
  if (item.type === "message") return messageHeight(item);
  if (item.type === "note") return 30 + (lines(item.label).length - 1) * 13;
  if (item.type === "group" && item.kind === "loop") {
    return 23 + item.items.reduce((sum, child) => sum + itemHeight(child), 0) + 6;
  }
  if (item.type === "group" && item.kind === "alt") {
    return 22 + item.branches.reduce(
      (sum, branch) => sum + 18 + branch.items.reduce((inner, child) => inner + itemHeight(child), 0),
      0,
    ) + 6;
  }
  throw new Error(`Unknown item type: ${JSON.stringify(item)}`);
}

function renderScenario(scenario) {
  const gap = scenario.participants.length <= 4 ? 210 : 130;
  const left = 68;
  const xs = scenario.participants.map((_, index) => left + index * gap);
  const plotLeft = 16;
  const plotRight = xs.at(-1) + 68;
  const width = plotRight + 16;
  const headerTop = 8;
  const headerHeight = 40;
  const lifeStart = headerTop + headerHeight;
  let y = lifeStart + 10;
  const backgrounds = [];
  const foregrounds = [];
  const state = { counter: 0 };

  function renderMessage(item, top) {
    const h = messageHeight(item);
    const yLine = top + h - 7;
    const fromX = xs[item.from];
    const toX = xs[item.to];
    const color = item.error ? C.red : C.line;
    state.counter += 1;

    if (fromX === toX) {
      const loopWidth = 35;
      foregrounds.push(`<path d="M ${fromX} ${yLine - 10} H ${fromX + loopWidth} V ${yLine} H ${fromX + 9}" fill="none" stroke="${color}" stroke-width="1.5" marker-end="url(#arrow${item.error ? "Red" : ""})"/>`);
      foregrounds.push(textBlock(fromX + loopWidth + 5, top + 12, item.label, { anchor: "start" }));
    } else {
      const direction = Math.sign(toX - fromX);
      const startX = fromX + direction * 11;
      const endX = toX - direction * 8;
      foregrounds.push(`<line x1="${startX}" y1="${yLine}" x2="${endX}" y2="${yLine}" stroke="${color}" stroke-width="1.5" ${item.dashed ? 'stroke-dasharray="5 4"' : ""} marker-end="url(#arrow${item.error ? "Red" : ""})"/>`);
      foregrounds.push(textBlock((fromX + toX) / 2, top + 12, item.label));
    }

    foregrounds.push(`<circle cx="${fromX}" cy="${yLine}" r="10" fill="${color}"/>`);
    foregrounds.push(textBlock(fromX, yLine + 3.5, String(state.counter), { size: 9.5, fill: "#FFFFFF", weight: 500 }));
    return top + h;
  }

  function renderNote(item, top) {
    const h = itemHeight(item);
    const rows = lines(item.label);
    const boxWidth = Math.min(plotRight - plotLeft - 60, Math.max(215, Math.max(...rows.map((row) => row.length)) * 7.1));
    const x = (plotLeft + plotRight - boxWidth) / 2;
    foregrounds.push(`<rect x="${x}" y="${top + 4}" width="${boxWidth}" height="${h - 8}" rx="3" fill="${C.note}" stroke="${C.noteBorder}" stroke-width="1.2"/>`);
    foregrounds.push(textBlock(x + boxWidth / 2, top + 20, item.label, { weight: 500 }));
    return top + h;
  }

  function renderItems(items, top) {
    let cursor = top;
    for (const item of items) {
      if (item.type === "message") cursor = renderMessage(item, cursor);
      else if (item.type === "note") cursor = renderNote(item, cursor);
      else if (item.type === "group") cursor = renderGroup(item, cursor);
    }
    return cursor;
  }

  function renderGroup(item, top) {
    const h = itemHeight(item);
    foregrounds.push(`<rect x="${plotLeft + 5}" y="${top}" width="${plotRight - plotLeft - 10}" height="${h}" rx="3" fill="none" stroke="${C.violet}" stroke-width="1.25" stroke-dasharray="4 3"/>`);
    const kindLabel = item.kind === "loop" ? "loop" : "alt";
    foregrounds.push(`<rect x="${plotLeft + 5}" y="${top}" width="42" height="20" fill="#FFFFFF" stroke="${C.violet}" stroke-width="1.25"/>`);
    foregrounds.push(textBlock(plotLeft + 26, top + 14, kindLabel, { size: 11.5, weight: 500 }));

    if (item.kind === "loop") {
      foregrounds.push(textBlock(plotRight - 10, top + 14, item.label, { anchor: "end", size: 11.5, weight: 500 }));
      renderItems(item.items, top + 22);
    } else {
      let cursor = top + 22;
      item.branches.forEach((branch, index) => {
        if (index > 0) {
          foregrounds.push(`<line x1="${plotLeft + 5}" y1="${cursor}" x2="${plotRight - 5}" y2="${cursor}" stroke="${C.violet}" stroke-width="1.1" stroke-dasharray="4 3"/>`);
        }
        foregrounds.push(textBlock(plotRight - 10, cursor + 14, `[${branch.label}]`, { anchor: "end", size: 11.5, weight: 500 }));
        cursor = renderItems(branch.items, cursor + 18);
      });
    }
    return top + h;
  }

  for (const section of scenario.sections) {
    const sectionHeight = 31 + section.items.reduce((sum, item) => sum + itemHeight(item), 0) + 7;
    backgrounds.push(`<rect x="${plotLeft}" y="${y}" width="${plotRight - plotLeft}" height="${sectionHeight}" fill="${section.color}"/>`);
    const bannerWidth = Math.min(plotRight - plotLeft - 40, Math.max(230, section.label.length * 7.5));
    const bannerX = (plotLeft + plotRight - bannerWidth) / 2;
    foregrounds.push(`<rect x="${bannerX}" y="${y + 4}" width="${bannerWidth}" height="23" rx="2" fill="${C.note}" stroke="${C.noteBorder}" stroke-width="1.2"/>`);
    foregrounds.push(textBlock(bannerX + bannerWidth / 2, y + 20, section.label, { weight: 500, size: 13 }));
    renderItems(section.items, y + 31);
    y += sectionHeight;
  }

  const height = y + 12;
  const defs = `<defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L8,4 L0,8 Z" fill="${C.line}"/></marker>
    <marker id="arrowRed" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L8,4 L0,8 Z" fill="${C.red}"/></marker>
  </defs>`;
  const headers = scenario.participants.map((participant, index) => {
    const x = xs[index];
    return `<rect x="${x - 52}" y="${headerTop}" width="104" height="${headerHeight}" rx="5" fill="#FFFFFF" stroke="${C.blue}" stroke-width="1.5"/>${textBlock(x, headerTop + 25, participant, { weight: 500, size: 14.5 })}`;
  }).join("");
  const lifelines = xs.map((x) => `<line x1="${x}" y1="${lifeStart}" x2="${x}" y2="${height - 8}" stroke="${C.blue}" stroke-width="1.25"/>`).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Diagram sekwencji: ${esc(scenario.file)}">
  ${defs}
  <rect width="100%" height="100%" fill="#FFFFFF"/>
  ${backgrounds.join("\n")}
  ${lifelines}
  ${headers}
  ${foregrounds.join("\n")}
</svg>\n`;
}

for (const scenario of scenarios) {
  const output = path.join(__dirname, `${scenario.file}.svg`);
  fs.writeFileSync(output, renderScenario(scenario), "utf8");
  process.stdout.write(`${path.basename(output)}\n`);
}

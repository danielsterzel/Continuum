import csv
import sys
from datetime import datetime
from pathlib import Path
from statistics import mean, median

import matplotlib.pyplot as plt

log_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "logs" / "sync_latency.csv"
output_path = log_path.with_suffix(".png")

with log_path.open() as file:
    rows = list(csv.DictReader(file))

times = [datetime.fromisoformat(row["timestamp"]) for row in rows]
latencies = [float(row["latency_ms"]) / 1000 for row in rows]

fig, (ax_time, ax_hist) = plt.subplots(1, 2, figsize=(12, 5))

ax_time.plot(times, latencies, "o", markersize=4)
ax_time.axhline(mean(latencies), color="red", linestyle="--", label=f"średnia {mean(latencies):.2f} s")
ax_time.axhline(median(latencies), color="green", linestyle=":", label=f"mediana {median(latencies):.2f} s")
ax_time.set_title("Opóźnienie synchronizacji w czasie")
ax_time.set_xlabel("Czas")
ax_time.set_ylabel("Opóźnienie [s]")
ax_time.legend()
fig.autofmt_xdate()

ax_hist.hist(latencies, bins=30)
ax_hist.set_title("Rozkład opóźnienia synchronizacji")
ax_hist.set_xlabel("Opóźnienie [s]")
ax_hist.set_ylabel("Liczba zmian")

fig.tight_layout()
fig.savefig(output_path, dpi=150)
print(f"Zapisano wykres: {output_path}")
plt.show()

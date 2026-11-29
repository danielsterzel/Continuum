export function formatDate(date: string | number | undefined) {
  if (date === undefined || date === "") {
    return "-";
  }

  const numericDate =
    typeof date === "number"
      ? date
      : /^\d+(?:\.\d+)?$/.test(date)
        ? Number(date)
        : null;
  const parsedDate =
    numericDate === null
      ? new Date(date)
      : new Date(
          numericDate < 1_000_000_000_000 ? numericDate * 1000 : numericDate,
        );

  if (Number.isNaN(parsedDate.getTime())) {
    return "-";
  }

  return parsedDate.toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

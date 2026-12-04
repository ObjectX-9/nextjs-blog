export function parseSkillPrice(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(value.trim())) return;
  const [yuan, fen = ""] = value.trim().split(".");
  return Number(yuan) * 100 + Number(fen.padEnd(2, "0"));
}

export function skillPriceAmount(priceFen: number) {
  return (priceFen / 100).toFixed(2);
}

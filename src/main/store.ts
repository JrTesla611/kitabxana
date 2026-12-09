import { app } from "electron";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Loan, LoanInput } from "../shared/types";

type Data = { password: { salt: string; hash: string } | null; loans: Loan[] };

const file = () => join(app.getPath("userData"), "kitabxana.json");
let data: Data = { password: null, loans: [] };

export function load() {
  if (!existsSync(file())) return;
  data = JSON.parse(readFileSync(file(), "utf8"));
  // One rolling backup per launch, in case a bad import needs undoing.
  copyFileSync(file(), file() + ".bak");
}

// Write to a temp file then rename, so a crash mid-write never corrupts the data.
function save() {
  writeFileSync(file() + ".tmp", JSON.stringify(data, null, 1));
  renameSync(file() + ".tmp", file());
}

const hash = (pw: string, salt: string) => scryptSync(pw, salt, 64).toString("hex");

export const hasPassword = () => !!data.password;

export function setPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  data.password = { salt, hash: hash(pw, salt) };
  save();
}

export function checkPassword(pw: string) {
  if (!data.password) return false;
  const a = Buffer.from(hash(pw, data.password.salt), "hex");
  return timingSafeEqual(a, Buffer.from(data.password.hash, "hex"));
}

export const loans = () => data.loans;

export function addLoan(input: LoanInput) {
  const loan = { ...input, id: randomUUID() };
  data.loans.push(loan);
  save();
  return loan;
}

export function updateLoan(id: string, input: LoanInput) {
  const i = data.loans.findIndex((l) => l.id === id);
  if (i < 0) throw new Error("Qeyd tapılmadı");
  data.loans[i] = { ...input, id };
  save();
  return data.loans[i];
}

export function removeLoan(id: string) {
  data.loans = data.loans.filter((l) => l.id !== id);
  save();
}

// Same student + book + day counts as the same loan, so re-importing a sheet adds nothing twice.
const key = (l: LoanInput) => [l.cls, l.inv, l.first, l.last, l.title, l.given].join("|").toLowerCase();

export function importLoans(rows: LoanInput[]) {
  const seen = new Set(data.loans.map(key));
  let added = 0;
  for (const r of rows) {
    if (seen.has(key(r))) continue;
    seen.add(key(r));
    data.loans.push({ ...r, id: randomUUID() });
    added++;
  }
  save();
  return { added, skipped: rows.length - added };
}

export type Loan = {
  id: string;
  cls: string; // "6b"
  inv: string; // inventory number, may be empty in old sheets
  first: string;
  last: string;
  studentId: string;
  title: string;
  count: number;
  given: string; // YYYY-MM-DD
  due: string | null;
  returned: string | null; // null = still with the student
  note: string;
};

export type LoanInput = Omit<Loan, "id">;

export type ImportResult = { added: number; skipped: number; bad: number; sheets: number } | null;

export type UpdateState =
  | { phase: "none" }
  | { phase: "downloading" | "error"; version: string; percent: number }
  | { phase: "ready"; version: string };

export type Api = {
  status(): Promise<{ hasPassword: boolean }>;
  setup(password: string): Promise<boolean>;
  login(password: string): Promise<boolean>;
  logout(): Promise<void>;
  changePassword(oldPw: string, newPw: string): Promise<boolean>;
  list(): Promise<Loan[]>;
  add(loan: LoanInput): Promise<Loan>;
  update(id: string, loan: LoanInput): Promise<Loan>;
  remove(id: string): Promise<void>;
  importXlsx(): Promise<ImportResult>;
  exportXlsx(): Promise<string | null>;
  exportReport(month: string): Promise<string | null>;
  exportTable(name: string, rows: (string | number)[][]): Promise<string | null>;
  version(): Promise<string>;
  updateState(): Promise<UpdateState>;
  onUpdate(cb: (s: UpdateState) => void): void;
  installUpdate(): Promise<void>;
};

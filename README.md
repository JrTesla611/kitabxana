# Kitabxana

Kaspi Liseyi library desktop app (Electron + React + Tailwind). Same look as vote.linko.team.

```bash
npm install
npm run dev         # live dev window
npm run dist:win    # Windows installer → dist/ (needs wine when built from Linux)
```

- First launch asks the admin to create a password (scrypt hash, stored locally).
- Data: `kitabxana.json` in the app's userData folder (`%APPDATA%/kitabxana` on Windows), plus a `.bak` copy taken on every launch.
- **Excel idxal** reads the library's monthly sheet (Sinif | – | İnventar nöm | Ad Soyad | Kitabın adı | say | Verilmə | Qaytarılma | qeyd).
  Re-importing the same file adds nothing twice. Typo years like `22.09.226` are repaired and noted in "qeyd".
- **Excel ixrac** writes the same layout (Şagird ID goes into the blank column B, due date into J), so an export can be imported back.
- Loans without a due date count as 14 days (`LOAN_DAYS` in `src/renderer/src/lib.ts`).
- `KITABXANA_DATA=/some/dir npm run dev` runs against a throwaway data folder.

# mixora-balance

**A personal finance tracker for Windows that works offline.** See what you have today, what you owe and what you expect to receive. Keep your records on your own computer, without signing up for an account.

[**Download for Windows x64**](https://github.com/mixorastudiodev/mixora-balance/releases/download/v1.1.1/mixora-balance-1.1.1-windows-x64-setup.exe) · [All releases](https://github.com/mixorastudiodev/mixora-balance/releases) · [Türkçe rehber](README.tr.md)

![The English dashboard shows balances, upcoming payments, six months of cash flow and recent transactions using sample data](docs/overview.png)

## Start with your own numbers

1. Run the [Windows installer](https://github.com/mixorastudiodev/mixora-balance/releases/download/v1.1.1/mixora-balance-1.1.1-windows-x64-setup.exe) or download the [standalone EXE](https://github.com/mixorastudiodev/mixora-balance/releases/latest/download/mixora-balance.exe). Both use [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). If the runtime is missing, the installer needs internet access to download it. The binaries are unsigned, so Windows may show a publisher warning.
2. The app starts in Turkish. Open **Ayarlar → Görünüm → Dil / Language** and choose **English**. Your choice also applies to the lock screen. Windows controls the native date picker.
3. Your **Personal** profile starts with a zero balance and an empty history. The screenshots show example entries only. Choose **Personal → New Profile** to keep household and freelance expenses separate.
4. In **Quick Entry**, choose **Income** or **Expense**, enter an amount, select a category and save. Thousands separators appear as you type. Changing the currency setting changes the symbol across profiles without converting the amounts.

## When a payment arrives

Suppose a client owes you ₺2,500. Add a **Receivable** with the client's name and due date. Your cash balance stays the same while the payment is pending. When the money arrives, select **Received**. The app adds one linked income entry on that day. Use **Undo** if you marked it too early. A debt works the same way, with **Paid** creating an expense.

| Question | Where to look |
| --- | --- |
| How much cash is left? | **Overview** shows income minus expenses. Pending payments appear separately, ordered by due date. |
| Where did I spend the most? | **Charts** ranks expenses by category. Choose a preset or set both dates to compare income in green with expenses in red. |
| What changed last month? | **History** lets you search descriptions and filter changes by month, type and action. Deleted entries retain only the deletion time and type. |
| How much did one category cost? | Filter **Cash Flow** by category and month. The totals follow the visible entries. |

![A six-month line chart, projected balance and spending breakdown by category](docs/charts.png)

Both ends of a date range are included. Cash flow uses transaction dates. The projected balance adds pending receivables and subtracts unpaid debts due in that range.

## Your records and backups

Windows stores the app's WebView2 data under `%LOCALAPPDATA%\app.mixora-balance.desktop`. Sharing the installer or EXE does not share your records.

- **Moving from an earlier app name or another PC?** Open the old app and choose **Ayarlar → JSON Dışa Aktar**. In mixora-balance, choose **Settings → Import JSON**. The new app uses separate local storage. Back up the destination first because importing replaces all profiles, theme and currency.
- **Export JSON** to back up every profile, including history and categories. **Export CSV** to review the active profile in a spreadsheet. Linked payments also appear alongside their original debts or receivables. Sum only Income and Expense rows for cash flow.
- **Settings → App Password** encrypts all profiles on this device. Use at least eight characters. The lock button hides the ledger until you unlock it. Local encryption uses PBKDF2-SHA-256 with 600,000 iterations and XChaCha20-Poly1305. Your password and language preference stay separate from JSON backups.

**There is no password recovery. JSON and CSV exports are unencrypted.** Keep them in a safe place. Enabling a password cannot protect older exports or erase old disk traces.

## Build from source

Use Windows x64, Node.js 24+, npm, stable Rust MSVC, Visual Studio C++ Build Tools, Windows SDK and WebView2. See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```powershell
npm ci
npm test
npm run installer
```

The build creates `mixora-balance.exe` in the project root and an NSIS installer under `src-tauri/target/release/bundle/nsis/`. Use `npm run desktop` for development or `npm run exe` for the standalone executable.

The interface uses React, TypeScript and Tailwind CSS. Tauri 2 hosts the desktop window and handles file saving. Financial calculations live in `src/domain`, storage and exports in `src/storage`, and language strings in `src/i18n.ts`.

## License

[MIT](LICENSE). [Geist](docs/Geist-LICENSE.txt) and [Lucide](docs/Lucide-LICENSE.txt) retain their respective licenses.

// Weekly: upload the encrypted pg_dump made by .github/workflows/backup.yml to Drive and keep the newest 12.
import { readFileSync } from "node:fs";
import { need } from "./lib/env.ts";
import { driveDelete, driveList, driveUpload } from "./lib/google.ts";

const folder = need("DRIVE_BACKUP_FOLDER_ID");
const file = process.argv[2];
if (!file) { console.error("usage: node backup-upload.ts <file.sql.age>"); process.exit(1); }
const name = `ppi-bursa-${new Date().toISOString().slice(0, 10)}.sql.age`;
await driveUpload(folder, name, "application/octet-stream", readFileSync(file));
const old = (await driveList(folder, "ppi-bursa-")).slice(12);
for (const f of old) await driveDelete(f.id);
console.log(`Uploaded ${name}; removed ${old.length} old backups.`);

import { buildFullBackup, downloadBackup } from "./fullBackup";

const LAST_KEY = "health_last_auto_backup"; // YYYY-MM
const ENABLED_KEY = "health_auto_backup_enabled";

export const getAutoBackupEnabled = () =>
  localStorage.getItem(ENABLED_KEY) !== "false"; // default ON

export const setAutoBackupEnabled = (on: boolean) =>
  localStorage.setItem(ENABLED_KEY, on ? "true" : "false");

export const getLastAutoBackupMonth = () => localStorage.getItem(LAST_KEY);

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** Returns true if a monthly backup is due this month and not yet done. */
export const isMonthlyBackupDue = () => {
  if (!getAutoBackupEnabled()) return false;
  return getLastAutoBackupMonth() !== currentMonth();
};

/** Runs the backup, downloads it, records the month. */
export const runMonthlyBackup = async (userId: string) => {
  const backup = await buildFullBackup(userId);
  downloadBackup(backup);
  localStorage.setItem(LAST_KEY, currentMonth());
  return backup;
};

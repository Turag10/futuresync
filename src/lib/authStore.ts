export interface StoredAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = "futuresync_accounts_v1";

function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const text = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback if SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function makeAccountId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `acct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function registerLocalAccount(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ id: string; name: string; username: string; email: string }> {
  const name = input.name.trim();
  const username = input.username.trim();
  const email = input.email.trim().toLowerCase();

  if (!username || username.length < 3) {
    throw new Error("Username must be at least 3 characters.");
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
    throw new Error("That username is already taken.");
  }
  if (accounts.some((a) => a.email.toLowerCase() === email)) {
    throw new Error("An account with that email already exists.");
  }

  const id = makeAccountId();
  const passwordHash = await hashPassword(input.password, email);

  const account: StoredAccount = {
    id,
    name,
    username,
    email,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  saveAccounts([...accounts, account]);
  return { id, name, username, email };
}

export async function authenticateLocalAccount(
  identifier: string,
  password: string
): Promise<{ id: string; name: string; username: string; email: string }> {
  const lookup = identifier.trim().toLowerCase();
  const accounts = loadAccounts();
  const match = accounts.find(
    (a) => a.username.toLowerCase() === lookup || a.email.toLowerCase() === lookup
  );

  if (!match) {
    throw new Error("Account not found. Please check your username or sign up.");
  }

  const candidateHash = await hashPassword(password, match.email);
  if (candidateHash !== match.passwordHash) {
    throw new Error("Incorrect password. Please try again.");
  }

  return {
    id: match.id,
    name: match.name,
    username: match.username,
    email: match.email,
  };
}

export async function resetLocalAccountPassword(
  identifier: string,
  newPassword: string
): Promise<string> {
  const lookup = identifier.trim().toLowerCase();
  const cleanPass = newPassword.trim();
  if (cleanPass.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex(
    (a) => a.username.toLowerCase() === lookup || a.email.toLowerCase() === lookup
  );
  if (idx === -1) {
    throw new Error("No account found with that username or email.");
  }

  const target = accounts[idx];
  const newHash = await hashPassword(cleanPass, target.email);
  const updated = [...accounts];
  updated[idx] = { ...target, passwordHash: newHash };
  saveAccounts(updated);
  return target.username;
}

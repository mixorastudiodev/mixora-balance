import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { equalBytes, managedNonce, randomBytes } from "@noble/ciphers/utils.js";
import { base64 } from "@scure/base";
import { z } from "zod";
import { schema, type Database } from "../domain/model.ts";
import { sample } from "../domain/sample.ts";

const storageKey = "mixora-balance.v1";
const encrypted = z.strictObject({
  protection: z.literal(1),
  salt: z.base64().length(24),
  data: z.base64(),
});
const cipher = managedNonce(xchacha20poly1305);
const encoder = new TextEncoder();
type Secret = { salt: string; key: Uint8Array };
export class PasswordError extends Error {}

async function derive(password: string, salt: string): Promise<Secret> {
  const bytes = encoder.encode(password);
  try {
    const material = await crypto.subtle.importKey(
      "raw",
      bytes,
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        iterations: 600_000,
        salt: new Uint8Array(base64.decode(salt)),
      },
      material,
      256,
    );
    return { salt, key: new Uint8Array(bits) };
  } finally {
    bytes.fill(0);
  }
}

function decode(raw: string, secret: Secret | null): Database {
  if (!secret) return schema.parse(JSON.parse(raw));
  const { data } = encrypted.parse(JSON.parse(raw));
  let bytes: Uint8Array;
  try {
    bytes = cipher(secret.key).decrypt(base64.decode(data));
  } catch {
    throw new PasswordError();
  }
  try {
    return schema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  } finally {
    bytes.fill(0);
  }
}

function encode(db: Database, secret: Secret | null) {
  const plain = JSON.stringify(schema.parse(db));
  if (!secret) return plain;
  const bytes = encoder.encode(plain);
  try {
    const data = base64.encode(cipher(secret.key).encrypt(bytes));
    return JSON.stringify({ protection: 1, salt: secret.salt, data });
  } finally {
    bytes.fill(0);
  }
}

export class BookStorage {
  readonly #storage: Pick<Storage, "getItem" | "setItem">;
  #raw: string | null = null;
  // undefined denies writes until a valid database has been opened.
  #secret: Secret | null | undefined;

  constructor(storage: Pick<Storage, "getItem" | "setItem">) {
    this.#storage = storage;
  }
  get protected() {
    return this.#secret !== null;
  }

  read(): Database | "locked" {
    this.lock();
    const raw = this.#storage.getItem(storageKey);
    this.#raw = raw;
    if (raw === null) {
      const initial = sample();
      this.#persist(initial, null);
      return initial;
    }
    const value: unknown = JSON.parse(raw);
    if (encrypted.safeParse(value).success) return "locked";
    const db = schema.parse(value);
    this.#secret = null;
    return db;
  }

  lock() {
    this.#secret?.key.fill(0);
    this.#secret = undefined;
  }

  async unlock(password: string) {
    const raw = this.#raw;
    if (!raw || this.#secret !== undefined) throw Error("Kilitli kayıt yok.");
    const { salt } = encrypted.parse(JSON.parse(raw));
    const secret = await derive(password, salt);
    try {
      const db = decode(raw, secret);
      if (this.#storage.getItem(storageKey) !== raw)
        throw Error("Kayıt değişti.");
      this.#secret = secret;
      return db;
    } catch (error) {
      secret.key.fill(0);
      throw error;
    }
  }

  write(db: Database) {
    if (this.#secret === undefined) throw Error("Uygulama kilitli.");
    this.#persist(db, this.#secret);
  }

  async updatePassword(current: string, next: string | null) {
    const previous = this.#secret,
      raw = this.#raw;
    if (previous === undefined || !raw) throw Error("Uygulama kilitli.");
    if (next !== null && next.trim().length < 8)
      throw Error("Parola en az 8 karakter olmalı.");
    if (previous) {
      const candidate = await derive(current, previous.salt);
      const valid = equalBytes(candidate.key, previous.key);
      candidate.key.fill(0);
      if (!valid) throw new PasswordError();
    }
    const secret =
      next === null ? null : await derive(next, base64.encode(randomBytes(16)));
    try {
      if (this.#raw !== raw || this.#secret !== previous)
        throw Error("Oturum değişti.");
      this.#persist(decode(raw, previous), secret);
      previous?.key.fill(0);
    } catch (error) {
      secret?.key.fill(0);
      throw error;
    }
  }

  #persist(db: Database, secret: Secret | null) {
    const raw = encode(db, secret);
    if (this.#storage.getItem(storageKey) !== this.#raw)
      throw Error("Kayıt değişti.");
    // One atomic replacement. Keep the current key until the write succeeds.
    this.#storage.setItem(storageKey, raw);
    this.#raw = raw;
    this.#secret = secret;
  }
}

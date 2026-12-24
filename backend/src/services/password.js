const bcrypt = require("bcrypt");
const { randomBytes } = require("node:crypto");

function validPassword(value) {
  return typeof value === "string" && value.length > 0 && Buffer.byteLength(value) <= 72;
}

function hashPassword(value) {
  if (!validPassword(value)) throw Error("Password must be 1-72 UTF-8 bytes");
  return bcrypt.hash(value, 12);
}

// Pay the same comparison cost for an unknown username.
let dummyHash;
async function verifyPassword(value, hash) {
  dummyHash ??= hashPassword(randomBytes(32).toString("hex"));
  const fallback = await dummyHash;
  return bcrypt.compare(value, hash || fallback);
}

module.exports = { validPassword, hashPassword, verifyPassword };

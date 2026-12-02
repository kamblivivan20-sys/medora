// Generates a fresh set of production secrets: `npm run secrets`
// Optional: `npm run secrets -- "YourAdminPassword"` to choose the admin password yourself.
// Paste the output into Railway → your service → Variables. Never commit these values.
import crypto from "crypto";
import bcrypt from "bcryptjs";

const rand = (bytes) => crypto.randomBytes(bytes).toString("base64url");

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const adminPassword = process.argv[2] || `${rand(12)}Aa1`;
const adminHash = await bcrypt.hash(adminPassword, 12);

const vars = {
  JWT_SECRET: rand(48),
  E2EE_MASTER_KEY: crypto.randomBytes(32).toString("base64"),
  QR_HMAC_SECRET: rand(32),
  E2EE_RSA_PUBLIC_KEY: Buffer.from(publicKey).toString("base64"),
  E2EE_RSA_PRIVATE_KEY: Buffer.from(privateKey).toString("base64"),
  ADMIN_USERNAME: `director_${rand(4).toLowerCase().replace(/[^a-z0-9]/g, "")}`,
  ADMIN_PASSWORD_HASH_B64: Buffer.from(adminHash).toString("base64"),
  ADMIN_ACCESS_KEY: rand(24),
};

console.log("\n# ---- Paste these into Railway → Variables (Raw Editor) ----\n");
for (const [k, v] of Object.entries(vars)) console.log(`${k}="${v}"`);
console.log("\n# ---- Save these somewhere safe (password manager). They are NOT stored anywhere. ----");
console.log(`# Director username:   ${vars.ADMIN_USERNAME}`);
console.log(`# Director password:   ${adminPassword}`);
console.log(`# Director access key: ${vars.ADMIN_ACCESS_KEY}`);
console.log("# Keep E2EE_MASTER_KEY safe: if it is lost, encrypted patient records cannot be read.\n");

/**
 * Configuração guiada: npm run setup
 *
 *   npm run setup                          pergunta o que falta e deixa tudo pronto
 *   npm run setup -- --local               backend Convex local, sem conta
 *   npm run setup -- --admin voce@x.com    dá acesso ao painel admin a uma conta já criada no site
 *
 * As chaves ficam só no .env.local (fora do git) e nas variáveis do seu Convex.
 * Pode rodar quantas vezes quiser: o que já está configurado é mantido.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const args = process.argv.slice(2);
const local = args.includes("--local");
const adminEmail = args.includes("--admin") ? args[args.indexOf("--admin") + 1] : undefined;
const ENV_FILE = ".env.local";
const manifest = JSON.parse(fs.readFileSync("shy.json", "utf8"));

const ok = (msg) => console.log(`  ✓ ${msg}`);
const info = (msg) => console.log(`  • ${msg}`);
const title = (msg) => console.log(`\n${msg}`);
const fail = (msg) => {
  console.error(`\n  ✗ ${msg}\n`);
  process.exit(1);
};

/* ——— .env.local ——— */
const readEnv = () => {
  const out = {};
  if (!fs.existsSync(ENV_FILE)) return out;
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/\s+#.*$/, "").replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
};
const writeEnv = (name, value) => {
  const text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  const line = `${name}=${value}`;
  // Só espaços e tabs: \s também casaria a quebra de linha do Windows e juntaria esta linha com a anterior.
  const pattern = new RegExp(`^[ \\t]*${name}[ \\t]*=.*$`, "m");
  const next = pattern.test(text) ? text.replace(pattern, () => line) : `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
  fs.writeFileSync(ENV_FILE, next, { mode: 0o600 });
};

/* ——— perguntas ——— */
const interactive = process.stdin.isTTY;
const ask = async (question) => {
  if (!interactive) return "";
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(`  ${question} `)).trim();
  } finally {
    rl.close();
  }
};

/* ——— Convex ——— */
const convexBin = path.join("node_modules", "convex", "bin", "main.js");
const convex = (params, { quiet = false } = {}) => {
  const result = spawnSync(process.execPath, [convexBin, ...params], {
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    env: { ...process.env, ...(local ? { CONVEX_AGENT_MODE: "anonymous" } : {}) },
  });
  return { ok: result.status === 0, out: `${result.stdout ?? ""}`.trim(), err: `${result.stderr ?? ""}`.trim() };
};
const setBackendVar = (name, value) => {
  const r = convex(["env", "set", name, value], { quiet: true });
  if (!r.ok) fail(`Não consegui gravar ${name} no Convex.\n${r.err}`);
  ok(`${name} no Convex`);
};
const backendVar = (name) => {
  const r = convex(["env", "get", name], { quiet: true });
  return r.ok ? r.out : "";
};

/* ——— Clerk ——— */
const clerk = async (secret, route, init = {}) => {
  const res = await fetch(`https://api.clerk.com/v1${route}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
  });
  const body = await res.json().catch(() => null);
  if (res.status === 401) fail("O Clerk recusou a CLERK_SECRET_KEY. Confira em dashboard.clerk.com → API Keys.");
  if (!res.ok) fail(`O Clerk respondeu HTTP ${res.status}: ${body?.errors?.[0]?.message ?? "erro desconhecido"}`);
  return Array.isArray(body) ? body : (body?.data ?? body);
};

/** O endereço do emissor está codificado na própria chave pública. */
const issuerFrom = (publishable) => {
  const host = Buffer.from(publishable.split("_").slice(2).join("_"), "base64").toString("utf8").replace(/\$$/, "");
  return /^[a-z0-9.-]+\.[a-z]+$/i.test(host) ? `https://${host}` : null;
};

const clerkKeys = async () => {
  const env = readEnv();
  let pk = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  let sk = env.CLERK_SECRET_KEY;
  if (!pk || !sk) info("Crie uma aplicação grátis em https://dashboard.clerk.com e copie as chaves de API Keys.");
  if (!pk) pk = await ask("Chave pública (pk_...):");
  if (!/^pk_(test|live)_/.test(pk ?? "")) fail("Chave pública do Clerk ausente ou inválida (começa com pk_test_ ou pk_live_).");
  if (!sk) sk = await ask("Chave secreta (sk_...):");
  if (!/^sk_(test|live)_/.test(sk ?? "")) fail("Chave secreta do Clerk ausente ou inválida (começa com sk_test_ ou sk_live_).");
  writeEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", pk);
  writeEnv("CLERK_SECRET_KEY", sk);
  return { pk, sk };
};

const grantAdmin = async (email) => {
  title("Administrador");
  if (!email || !email.includes("@")) fail("Informe o e-mail: npm run setup -- --admin voce@email.com");
  const { sk } = await clerkKeys();
  const users = await clerk(sk, `/users?email_address=${encodeURIComponent(email)}`);
  if (!users.length) fail(`Nenhuma conta com ${email}. Entre no site com esse e-mail primeiro e rode de novo.`);
  const ids = new Set(backendVar("ADMIN_USER_IDS").split(",").map((s) => s.trim()).filter(Boolean));
  ids.add(users[0].id);
  setBackendVar("ADMIN_USER_IDS", [...ids].join(","));
  ok(`${email} agora acessa o painel admin.`);
};

const main = async () => {
  if (!fs.existsSync(convexBin)) fail("Rode `npm install` antes do setup.");
  if (adminEmail !== undefined || args.includes("--admin")) return grantAdmin(adminEmail);

  title("1/4  Login (Clerk)");
  const { pk, sk } = await clerkKeys();
  const issuer = issuerFrom(pk);
  if (!issuer) fail("Não consegui ler o endereço do Clerk na chave pública. Copie a chave inteira.");
  const templates = await clerk(sk, "/jwt_templates");
  if (templates.some((t) => t.name === "convex")) {
    ok('JWT template "convex" já existe');
  } else {
    await clerk(sk, "/jwt_templates", {
      method: "POST",
      body: JSON.stringify({
        name: "convex",
        claims: { aud: "convex", name: "{{user.full_name}}", email: "{{user.primary_email_address}}", picture: "{{user.image_url}}" },
        lifetime: 3600,
      }),
    });
    ok('JWT template "convex" criado no seu Clerk');
  }

  title("2/4  Backend (Convex)");
  if (!readEnv().CONVEX_DEPLOYMENT) {
    info(local ? "Criando um backend local, sem conta." : "O Convex vai abrir o login e criar o projeto.");
    // A primeira publicação pode falhar porque as variáveis ainda não existem: aqui só importa criar o deployment.
    convex(["dev", "--once", "--typecheck", "disable"], { quiet: local });
    if (!readEnv().CONVEX_DEPLOYMENT) fail("O Convex não criou o deployment. Rode `npx convex dev` para ver o motivo.");
  }
  setBackendVar("CLERK_JWT_ISSUER_DOMAIN", issuer);

  title("3/4  Recursos");
  const siteUrl = "http://localhost:3000";
  for (const v of manifest.env.filter((e) => e.where === "convex")) {
    if (["CLERK_JWT_ISSUER_DOMAIN", "ADMIN_USER_IDS"].includes(v.name) || backendVar(v.name)) continue;
    if (v.name === "SITE_URL") {
      setBackendVar(v.name, siteUrl);
      continue;
    }
    if (v.description.startsWith("Opcional")) continue;
    info(v.description);
    const value = process.env[v.name] || (await ask(`${v.name} (Enter para deixar para depois):`));
    if (value) setBackendVar(v.name, value);
    else info(`Depois: npx convex env set ${v.name} <valor>`);
  }

  title("4/4  Publicação");
  if (!convex(["dev", "--once"]).ok) fail("A publicação do backend falhou (veja a mensagem acima).");
  if (manifest.seed) {
    const seeded = convex(["run", manifest.seed], { quiet: true });
    if (!seeded.ok) fail(`Não consegui inserir o catálogo inicial.\n${seeded.err}`);
    ok(seeded.out.replace(/^"|"$/g, ""));
  }

  console.log(`
Tudo pronto.

  npm run dev:all                              abre o site em ${siteUrl}
  npm run setup -- --admin voce@email.com      depois de criar sua conta, libera o painel admin
`);
};

main().catch((err) => fail(err.message));

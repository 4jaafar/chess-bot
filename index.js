import TelegramBot from "node-telegram-bot-api";
import fs from "fs";

const token = process.env.TELEGRAM_BOT_TOKEN!;
const bot = new TelegramBot(token, { polling: true });

const DB_FILE = "data.json";

function load() {
  if (!fs.existsSync(DB_FILE)) {
    return { users: {}, banned: [] };
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}

function save(data: any) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ===== Chess API =====
async function getStats(username: string) {
  try {
    const res = await fetch(https://api.chess.com/pub/player/${username}/stats);
    const data = await res.json();

    return {
      blitz: data.chess_blitz?.last?.rating ?? null,
      rapid: data.chess_rapid?.last?.rating ?? null,
      bullet: data.chess_bullet?.last?.rating ?? null,
    };
  } catch {
    return null;
  }
}

// ===== Format =====
function format(username: string, s: any) {
  if (!s) return "❌ الحساب غير موجود";

  return `👤 ${username}

⚡️ Blitz: ${s.blitz ?? "-"}
🕐 Rapid: ${s.rapid ?? "-"}
🔫 Bullet: ${s.bullet ?? "-"}`;
}

// ===== Start =====
bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, "هلا 👋\n/register username");
});

// ===== Register =====
bot.onText(/\/register (.+)/, async (msg, match) => {
  const data = load();
  const id = String(msg.from!.id);
  const username = match![1];

  if (data.banned.includes(id)) {
    return bot.sendMessage(msg.chat.id, "🚫 انت محظور");
  }

  const stats = await getStats(username);
  if (!stats) return bot.sendMessage(msg.chat.id, "❌ الحساب غير موجود");

  data.users[id] = { username, chat: msg.chat.id };
  save(data);

  bot.sendMessage(msg.chat.id, ✅ تم التسجيل\n${format(username, stats)});
});

// ===== Profile =====
bot.onText(/\/profile/, async (msg) => {
  const data = load();
  const id = String(msg.from!.id);

  if (data.banned.includes(id)) return bot.sendMessage(msg.chat.id, "🚫 محظور");

  const user = data.users[id];
  if (!user) return bot.sendMessage(msg.chat.id, "سجل أول /register");

  const stats = await getStats(user.username);
  bot.sendMessage(msg.chat.id, format(user.username, stats));
});

// ===== Elo =====
bot.onText(/\/elo/, async (msg) => {
  const data = load();
  const id = String(msg.from!.id);

  if (!data.users[id]) return bot.sendMessage(msg.chat.id, "سجل أول");

  const stats = await getStats(data.users[id].username);

  bot.sendMessage(
    msg.chat.id,
    🔥 ${data.users[id].username}\nBlitz: ${stats?.blitz ?? "-"}
  );
});

// ===== Check =====
bot.onText(/\/check (.+)/, async (msg, match) => {
  const username = match![1];
  const stats = await getStats(username);

  bot.sendMessage(msg.chat.id, format(username, stats));
});

// ===== Top =====
bot.onText(/\/top/, async (msg) => {
  const data = load();
  const list: any[] = [];

  for (const id in data.users) {
    const u = data.users[id];

    if (u.chat === msg.chat.id) {
      const stats = await getStats(u.username);
      if (stats?.blitz) {
        list.push({ username: u.username, rating: stats.blitz });
      }
    }
  }

  list.sort((a, b) => b.rating - a.rating);

  const text = list
    .map((u, i) => ${i + 1}. ${u.username} — ${u.rating})
    .join("\n");

  bot.sendMessage(msg.chat.id, text || "ماكو لاعبين");
});

// ===== Match =====
bot.onText(/\/match/, async (msg) => {
  const data = load();
  const id = String(msg.from!.id);

  const me = data.users[id];
  if (!me) return bot.sendMessage(msg.chat.id, "سجل أول");

  const others = Object.values(data.users).filter(
    (u: any) => u.chat === msg.chat.id && u.username !== me.username
  );

  if (others.length === 0)
    return bot.sendMessage(msg.chat.id, "ماكو لاعبين");

  const opponent = others[Math.floor(Math.random() * others.length)];

  const meStats = await getStats(me.username);
  const opStats = await getStats(opponent.username);

  bot.sendMessage(
    msg.chat.id,
    ⚔️ ${me.username} (${meStats?.blitz}) VS ${opponent.username} (${opStats?.blitz})
  );
});

// ===== BAN =====
const OWNER = "Roko_4";

bot.onText(/\/ban (.+)/, (msg, match) => {
  const data = load();

  if (msg.from?.username !== OWNER) return;

  data.banned.push(match![1]);
  save(data);

  bot.sendMessage(msg.chat.id, "🚫 تم الحظر");
});

bot.onText(/\/unban (.+)/, (msg, match) => {
  const data = load();

  if (msg.from?.username !== OWNER) return;

  data.banned = data.banned.filter((x: string) => x !== match![1]);
  save(data);

  bot.sendMessage(msg.chat.id, "✅ تم فك الحظر");
});

console.log("Bot running...");

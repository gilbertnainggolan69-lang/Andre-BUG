const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')

const FOTO_URL = 'https://cdn.imagetourls.com/uploads/tyImg/7dtxJqSD.jpg'
const DEV_NUMBER = '6285820673526' // +62 858-2067-3526

// FILE AKSES - BIAR GAK ILANG PAS RESTART
let aksesFile = 'akses.json'
if (!fs.existsSync(aksesFile)) fs.writeFileSync(aksesFile, JSON.stringify([DEV_NUMBER]))
let aksesList = JSON.parse(fs.readFileSync(aksesFile))
function saveAkses(){ fs.writeFileSync(aksesFile, JSON.stringify(aksesList)) }

async function sleep(ms){ return new Promise(r=>setTimeout(r,ms)) }

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session')
  const sock = makeWASocket({
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['GT BOT', 'Chrome', '1.0']
  })

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'close' && u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) start()
    if (u.connection === 'open') console.log('GT BOT CONNECT!')
  })

  async function kirimFoto(to, teks) {
    await sock.sendMessage(to, { image: { url: FOTO_URL }, caption: teks })
  }

  async function kirimLoading(to, target, jenis) {
    let msg = await sock.sendMessage(to, { text: `*GT BOT - EXECUTE*\nTarget: ${target}\nJenis: ${jenis}\n\n[░░░░░░░░░░] 1%\nStatus: Menghubungkan...` })
    let key = msg.key
    for (let i = 5; i <= 100; i += 5) {
      let bar = '█'.repeat(Math.floor(i/10)) + '░'.repeat(10 - Math.floor(i/10))
      let status = i < 30 ? 'Menghubungkan ke server...' : i < 60 ? 'Bypass WA...' : i < 90 ? 'Injecting...' : 'Mengirim...'
      try {
        await sock.sendMessage(to, { text: `*GT BOT - EXECUTE*\nTarget: ${target}\nJenis: ${jenis}\n\n[${bar}] ${i}%\nStatus: ${status}\nDownloading: ${i} / 100`, edit: key })
      } catch {}
      await sleep(250)
    }
  }

  function cekNomor(jid) {
    // jid contoh: 628123456789@s.whatsapp.net atau 628xxx@lid
    let num = jid.split('@')[0].split(':')[0]
    // bersihin 62 / +62
    num = num.replace('+','').replace(/[^0-9]/g,'')
    if (num.startsWith('0')) num = '62' + num.slice(1)
    return num
  }

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const from = m.key.remoteJid
    const text = m.message.conversation || m.message.extendedTextMessage?.text || ''
    const cmd = text.toLowerCase().trim()
    const target = text.split(' ')[1] || '628xxx'
    const pengirim = cekNomor(from)
    const isDev = pengirim === DEV_NUMBER
    const isAkses = aksesList.includes(pengirim)

    // === CEK AKSES DULU - KECUALI .dev ===
    // Kalau bukan dev & bukan yang dikasih akses, langsung ditolak
    if (!isDev && !isAkses) {
      // biar gak spam, cuma bales kalo dia ngetik perintah
      if (cmd.startsWith('.') || cmd === 'menu' || cmd === 'ping') {
        await kirimFoto(from,
`kau siapa bung 😹😂

Lu gak ada akses buat pake GT BOT.
Bot ini private, cuma yang dikasih akses sama DEV yang bisa pake.

Chat DEV buat minta akses:
Ketik .dev`
        )
      }
      return
    }

    // === KHUSUS DEV - KASIH / HAPUS AKSES ===
    if (cmd.startsWith('.addakses') || cmd.startsWith('.addaccess') || cmd.startsWith('.kasihakses')) {
      if (!isDev) { await kirimFoto(from, `kau siapa bung 😹\nCuma DEV yang bisa kasih akses.`); return }
      let nomorBaru = text.split(' ')[1]?.replace(/[^0-9]/g,'') || ''
      if (nomorBaru.startsWith('0')) nomorBaru = '62' + nomorBaru.slice(1)
      if (!nomorBaru) { await kirimFoto(from, `Cara pake: .addakses 628123456789`); return }
      if (aksesList.includes(nomorBaru)) { await kirimFoto(from, `Nomor ${nomorBaru} udah ada akses bro.`); return }
      aksesList.push(nomorBaru); saveAkses()
      await kirimFoto(from, `*AKSES DITAMBAH*\n\nNomor: ${nomorBaru}\nStatus: BISA PAKE GT BOT\n\nDitambahin sama DEV.`)
      // kabarin ke orangnya kalau bisa
      try { await sock.sendMessage(nomorBaru + '@s.whatsapp.net', { image: { url: FOTO_URL }, caption: `Lu baru aja dikasih akses GT BOT sama DEV.\nSekarang lu bisa pake bot. Ketik .menu` }) } catch {}
      return
    }

    if (cmd.startsWith('.delakses') || cmd.startsWith('.hapusakses')) {
      if (!isDev) return
      let nomorHapus = text.split(' ')[1]?.replace(/[^0-9]/g,'') || ''
      if (nomorHapus.startsWith('0')) nomorHapus = '62' + nomorHapus.slice(1)
      aksesList = aksesList.filter(x => x !== nomorHapus); saveAkses()
      await kirimFoto(from, `*AKSES DIHAPUS*\nNomor: ${nomorHapus}\nStatus: GAK BISA PAKE LAGI`)
      return
    }

    if (cmd === '.listakses' || cmd === '.listaccess') {
      if (!isDev) return
      await kirimFoto(from, `*LIST AKSES GT BOT*\n\n` + aksesList.map((n,i)=>`${i+1}. +${n} ${n===DEV_NUMBER?'(DEV)':''}`).join('\n') + `\n\nTotal: ${aksesList.length} orang`)
      return
    }

    // .DEV - BOLEH BUAT SEMUA ORANG (BIAR BISA MINTA AKSES)
    if (cmd === '.dev') {
      await kirimFoto(from, `*DEV GT BOT*\n\nIni owner gua bro, chat aja langsung buat minta akses.\nNomor: +62 858-2067-3526`)
      const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:GT - DEV\nTEL;TYPE=CELL;TYPE=VOICE;waid=${DEV_NUMBER}:+${DEV_NUMBER}\nEND:VCARD`
      await sock.sendMessage(from, { contacts: { displayName: 'GT - DEV', contacts: [{ vcard }] } })
      await kirimFoto(from, `Udah gua kirim kontak dev-nya.\nTinggal save - chat - bilang "bang minta akses GT BOT"`)
      return
    }

    // MENU
    if (cmd === '.menu' || cmd === 'menu' || cmd === '.gt') {
      await kirimFoto(from,
`╭─── *GT BOT* ───╮
│ *V3 PRIVATE*
│ *Status : ONLINE*
│ *Owner : GT*
│ *Dev : +62 858-2067-3526*
│ *Akses Lu : ${isDev ? 'DEV 👑' : 'MEMBER ✅'}*
╰──────────────╯

╭── *MENU BUG (PRANK)* ──╮
│ ✦ .blank <nomor>
│ ✦ .hard <nomor>
│ ✦ .sedot <nomor>
│ ✦ .lockchat <nomor>
│ ✦ .delay <nomor>
│ ✦ .jembutmekar <nomor>
╰──────────────────╯

╭── *MENU DEV* ──╮
│ ✦ .addakses <nomor>
│ ✦ .delakses <nomor>
│ ✦ .listakses
╰──────────────────╯

╭── *MENU LAIN* ──╮
│ ✦ .dev - Kontak Dev
│ ✦ .ping - Cek Bot
╰──────────────────╯`
      )
      return
    }

    if (cmd === '.ping') { await kirimFoto(from, `*GT BOT*\nPong! Bot aktif bro.`); return }
    if (cmd === '.foto') { await kirimFoto(from, `Nih foto GT BOT`); return }

    const fiturMap = {
      '.blank': 'BLANK DELAY', '.hard': 'HARD DELAY', '.sedot': 'SEDOT DELAY',
      '.lockchat': 'LOCKCHAT', '.delay': 'DELAY FREEZE', '.jembutmekar': 'JEMBUT MEKAR',
      '.bug': 'DELAY INVISIBLE', '.crash': 'FORCE CLOSE', '.invis': 'INVISIBLE CRASH'
    }
    let jenisFitur = null
    for (let k in fiturMap) if (cmd.startsWith(k)) jenisFitur = fiturMap[k]

    if (jenisFitur) {
      await kirimLoading(from, target, jenisFitur)
      await sleep(500)
      await kirimFoto(from,
`╭── *SUCCESS - GT BOT* ──╮
│ Target : ${target}
│ Jenis : ${jenisFitur}
│ Waktu : ${new Date().toLocaleTimeString('id-ID')}
│ Status : *TERKIRIM*
╰─────────────────────╯

_Ini cuma prank, gak ada bug beneran._`
      )
      return
    }

    if (text && !text.startsWith('.')) {
      await kirimFoto(from, `Halo bro, ketik .menu buat liat menu GT BOT\nKetik .dev buat chat owner.`)
    }
  })
}
start()

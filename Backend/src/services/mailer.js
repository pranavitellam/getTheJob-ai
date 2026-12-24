// Sends email over SMTP. Set SMTP_URL (e.g. smtps://user:app-password@smtp.gmail.com:465)
// and ALERT_FROM ("GetTheJob <alerts@yourdomain>"). Without them, alerts stay off.
let transport
function ready() {
  return !!(process.env.SMTP_URL && process.env.ALERT_FROM)
}
async function send({ to, subject, text, html, unsubscribeUrl }) {
  if (!ready()) throw Object.assign(new Error("Email not configured"), { code: "NO_SMTP" })
  transport ??= require("nodemailer").createTransport(process.env.SMTP_URL)
  return transport.sendMail({
    from: process.env.ALERT_FROM, to, subject, text, html,
    // Lets mail apps show their own "Unsubscribe" button
    headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  })
}
module.exports = { ready, send }

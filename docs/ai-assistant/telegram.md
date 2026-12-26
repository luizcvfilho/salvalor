# Telegram channel

## Pilot experience

Add Telegram as the first external adapter. Link the bot from an authenticated SalValor session, confirm the private conversation, and show what data the bot can process and deliver. Begin with approved queries, optional notices and links that open SalValor. Add financial summaries with amounts only after an explicit preference change. As write capabilities become available, the conversation can prepare [purchases](ledger-entry.md), [investment records](investment-entry.md), [category changes](categories.md) and [tag changes](transaction-tags.md). Send an authenticated SalValor link for review and confirmation.

## Integration

- Use the official Bot API with `getUpdates` long polling, so the initial deployment uses outbound connections. Restrict the adapter to private chats and store the verified Telegram user and chat IDs for the active owner link. Use a short-lived single-use linking challenge, rate limits and an in-app confirmation. Deduplicate updates before acting and advance the polling offset after durable acceptance. Keep the bot token server-side. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)
- Call the shared assistant only after checking the channel link and the requested capability. Recheck the link and consent just before sending. Revocation invalidates later requests, pending actions and queued deliveries. Generate app links from approved actions and require the normal SalValor sign-in to open private data.
- Obtain specific, active, revocable consent before processing users' submitted content with the assistant. Review the Bot Developer Terms and Content Licensing Terms before enabling AI inference on this channel. Keep the pilot to messages voluntarily submitted in a linked private conversation. Exclude bot messages and attachments from training. Even with local inference, Telegram handles the messages exchanged on its platform. [Bot Developer Terms](https://telegram.org/tos/bot-developers) · [Content Licensing Terms](https://telegram.org/tos/content-licensing) · [Telegram privacy policy](https://telegram.org/privacy)

## Proposed touchpoints and acceptance

Add a small channel adapter, owner-scoped link storage and a way to link, revoke and choose what can be sent from SalValor. Keep replay metadata and transient job payloads only for their defined operational lifetime. Store neither financial data nor credentials in link URLs.

Test linking from a second Telegram account, expired challenges, revoked consent, group chats, updates repeated after a restart, polling outages and a financial amount disabled by preference. Confirm that a forwarded app link provides access only to an authorized SalValor session. Enable attachment handling separately after reviewing platform terms and the agreed retention policy.

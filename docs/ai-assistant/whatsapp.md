# WhatsApp channel

## Pilot experience

Use the same assistant after the in-app and Telegram pilots. Start with private replies, approved notices and authenticated links. A linked user can request a summary, search or draft according to the enabled capabilities. Drafts can cover [purchases](ledger-entry.md), [investment records](investment-entry.md), [category changes](categories.md), [tag changes](transaction-tags.md) and [reimbursements](reimbursements.md). Review and confirm in SalValor through the link.

## Integration

- Use the official WhatsApp Business Cloud API. Configure a business sender and expose only a dedicated HTTPS webhook. Validate the webhook setup request and verify Meta's signature on event deliveries. Accept supported events idempotently by provider message ID and hand them to a bounded worker so retries do not trigger duplicate actions. [WhatsApp platform overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/) · [Webhook setup and verification](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint)
- Pair the provider's verified sender identity with an authenticated SalValor account and use the provider's business-scoped user identifier when available. Apply revocable scopes before reading data and before sending a reply. Keep raw message bodies and credentials out of logs. Treat attachments as a separate opt-in after the platform and privacy review. [Webhook identity fields](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/)
- Confirm account eligibility, the terms for AI functionality and the price for the expected messages before enabling the channel. Follow the current service window, template and opt-in requirements for reminders or other outbound messages. The messaging platform has its own data handling and charges even when inference is local. [Platform pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/) · [AI provider pricing policy](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers/) · [WhatsApp Business Solution Terms](https://www.whatsapp.com/legal/business-solution-terms/)

## Proposed touchpoints and acceptance

Add a separate webhook route and adapter under the existing server boundary. Register only the allowed public callback in the trusted HTTPS gateway. Reuse the shared account linking, response policy and assistant tools. Track provider delivery status and define retry handling for uncertain sends.

Test invalid verification requests and signatures, replayed events, sender identity changes, revoked links, responses outside the service window and duplicate delivery after a retry. Use a test sender and synthetic financial data. Record eligibility and expected monthly message costs before production activation.

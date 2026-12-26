# Receipt capture

## User experience

Attach a photo or receipt in the assistant. It prepares a “Novo lançamento” draft with the information it can read. It shows the uploaded source for review and offers a possible match when a similar purchase already appears in “Lançamentos”. The user can correct the draft or open the existing purchase. Use the [manual ledger entry flow](ledger-entry.md) for text input and confirmation.

## Model and backend responsibilities

- Use local vision or local OCR with structured output to suggest the merchant, date, amount and currency. Allow fields to remain unknown. Ask the user to resolve ambiguous dates, conflicting totals or a missing manual destination account.
- Validate the attachment type and size, decode only supported files and treat extracted text as untrusted. Normalize the proposed values in the backend and match possible duplicates using merchant, date and amount. Show the evidence for a candidate before the user selects it.
- Send an editable draft to the existing manual transaction workflow. Check for duplicates again and apply normal validation at confirmation. Use bounded temporary storage for images and remove them after the processing or review window under the agreed retention policy.

## Proposed touchpoints and acceptance

Start with image attachments in the in-app assistant and reuse the [manual entry form](../../frontend/src/ui/pages/manual-movement-controls.tsx) and [ledger API](../../backend/app/manual_api.py). Evaluate photo capture in Safari on iPhone. Add attachments to external channels only after their [Telegram](telegram.md) or [WhatsApp](whatsapp.md) plan has been approved for that data type.

Test blurry photos, several candidate totals, BRL decimal separators, unsupported files and a matching Open Finance purchase. Use synthetic or explicitly provided test documents. Compare local vision and OCR extraction for accuracy, latency and memory before choosing a model for this workflow.

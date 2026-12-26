# Reimbursement drafts

## User experience

Ask “O hotel foi R$ 800, dividido em quatro, e a Ana já mandou o Pix”. The assistant proposes the shares and shows any eligible credits that may match Ana's payment. Open the draft in “A receber”, check the names, amounts and suggested credit, then confirm through the existing flow.

## Model and backend responsibilities

1. Extract participants, whether the user is included, any stated shares and a reference to the expense from the message. Ask for missing information when it changes the split or when several expenses fit.
2. Resolve the purchase for the authenticated owner. Use the existing split and allocation rules to calculate exact cents. Filter possible credits by owner, date, allocation state and the relevant amount. Show plausible alternatives when the evidence does not identify one payment.
3. Create a short-lived, editable draft. Treat “já mandou o Pix” as the user's statement. Use posted records and a confirmed link to record a reimbursement as received. On confirmation, recheck the credit, expense and allocation before writing through the existing reimbursement service.

## Proposed touchpoints and acceptance

Reuse [receivable calculations](../../frontend/src/lib/receivables.ts), the [reimbursement editor](../../frontend/src/components/details/receivable-editor.tsx) and [write validation](../../backend/app/receivable_api.py). Test splits with extra cents, partial receipts, multiple credits of the same amount, unrelated credits and a credit allocated after the draft was created. Verify that retries cannot create a duplicate allocation.
